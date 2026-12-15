import { auth, db, googleProvider } from "./firebase.js";
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signInWithPopup, onAuthStateChanged, signOut, updateProfile
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  collection, doc, setDoc, getDoc, getDocs, query, where, orderBy,
  addDoc, onSnapshot, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const $ = id => document.getElementById(id);
const panels = ["authPanel","messagingPanel","contactsPanel","settingsPanel","conversationPanel"];
let currentUser = null, activeChatId = null, stopMessages = null, stopChats = null, usersCache = [];

function showPanel(id) {
  panels.forEach(p => $(p).hidden = p !== id);
  $("bottomNav").hidden = id === "authPanel" || id === "conversationPanel";
  $("aiButton").hidden = id === "authPanel";
}
function toast(message) {
  const el = $("toast"); el.textContent = message; el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 3200);
}
function authMessage(message, isError=true) {
  $("authMessage").textContent = message;
  $("authMessage").style.color = isError ? "#ffc9a6" : "#00f5a0";
}
function friendlyError(error) {
  const map = {
    "auth/email-already-in-use":"Cette adresse e-mail possède déjà un compte.",
    "auth/invalid-email":"L'adresse e-mail est invalide.",
    "auth/weak-password":"Choisis un mot de passe d'au moins 6 caractères.",
    "auth/invalid-credential":"E-mail ou mot de passe incorrect.",
    "auth/popup-closed-by-user":"La fenêtre Google a été fermée.",
    "auth/unauthorized-domain":"Ce domaine n'est pas autorisé dans Firebase Authentication.",
    "permission-denied":"Firestore refuse l'accès. Vérifie les règles de sécurité."
  };
  return map[error.code] || error.message || "Une erreur est survenue.";
}
async function saveUser(user, name="") {
  const ref = doc(db,"users",user.uid);
  const snap = await getDoc(ref);
  const profile = {
    uid:user.uid, email:user.email || "", displayName:name || user.displayName || (user.email || "Utilisateur").split("@")[0],
    photoURL:user.photoURL || "", updatedAt:serverTimestamp()
  };
  if (!snap.exists()) profile.createdAt = serverTimestamp();
  await setDoc(ref, profile, {merge:true});
}
$("signupBtn").addEventListener("click", async () => {
  const email = $("authEmail").value.trim(), password = $("authPassword").value;
  if (!email || !password) return authMessage("Entre ton e-mail et ton mot de passe.");
  try {
    authMessage("Création du compte…", false);
    const cred = await createUserWithEmailAndPassword(auth,email,password);
    await saveUser(cred.user);
    authMessage("Compte créé avec succès.", false);
  } catch(e) { authMessage(friendlyError(e)); }
});
$("loginBtn").addEventListener("click", async () => {
  const email = $("authEmail").value.trim(), password = $("authPassword").value;
  if (!email || !password) return authMessage("Entre ton e-mail et ton mot de passe.");
  try {
    authMessage("Connexion…", false);
    await signInWithEmailAndPassword(auth,email,password);
  } catch(e) { authMessage(friendlyError(e)); }
});
$("googleBtn").addEventListener("click", async () => {
  try {
    authMessage("Ouverture de Google…", false);
    const cred = await signInWithPopup(auth,googleProvider);
    await saveUser(cred.user);
  } catch(e) { authMessage(friendlyError(e)); }
});

onAuthStateChanged(auth, async user => {
  currentUser = user;
  if (!user) {
    if (stopChats) stopChats(); stopChats = null;
    showPanel("authPanel"); $("presenceText").textContent = "Connecte-toi"; return;
  }
  $("presenceText").textContent = "En ligne";
  try { await saveUser(user); } catch(e) { toast("Profil : " + friendlyError(e)); }
  $("settingsName").textContent = user.displayName || "Utilisateur NEXALI";
  $("settingsEmail").textContent = user.email || "";
  $("settingsAvatar").textContent = (user.displayName || user.email || "N").slice(0,1).toUpperCase();
  showPanel("messagingPanel");
  listenChats();
});

function listenChats() {
  if (stopChats) stopChats();
  const q = query(collection(db,"chats"),where("members","array-contains",currentUser.uid));
  stopChats = onSnapshot(q, async snap => {
    const rows = [];
    for (const d of snap.docs) {
      const data = d.data();
      const otherId = (data.members || []).find(id => id !== currentUser.uid);
      let other = {displayName:"Discussion",photoURL:""};
      if (otherId) {
        try { const u = await getDoc(doc(db,"users",otherId)); if (u.exists()) other = u.data(); } catch {}
      }
      const msgs = await getDocs(query(collection(db,"chats",d.id,"messages"),orderBy("createdAt","desc")));
      const last = msgs.docs[0]?.data();
      rows.push({id:d.id,other,last});
    }
    renderChats(rows);
  }, err => toast("Chargement discussions : " + friendlyError(err)));
}
function renderChats(rows) {
  const list = $("chatList"); list.innerHTML = "";
  if (!rows.length) { list.innerHTML = '<div class="empty-state">Aucune discussion pour le moment. Appuie sur + pour trouver un contact.</div>'; return; }
  rows.sort((a,b) => (b.last?.createdAt?.seconds||0) - (a.last?.createdAt?.seconds||0));
  rows.forEach(row => {
    const card = document.createElement("button"); card.className = "chat-card";
    const avatar = document.createElement("div"); avatar.className="avatar";
    if (row.other.photoURL) { const img=document.createElement("img"); img.src=row.other.photoURL; img.alt=""; avatar.append(img); }
    else avatar.textContent=(row.other.displayName||"N").slice(0,1).toUpperCase();
    const main=document.createElement("div"); main.className="chat-main";
    const title=document.createElement("div"); title.className="chat-title"; title.textContent=row.other.displayName||"Utilisateur";
    const preview=document.createElement("div"); preview.className="chat-preview"; preview.textContent=row.last?.text||"Démarrer la conversation";
    main.append(title,preview);
    const meta=document.createElement("div"); meta.className="chat-meta";
    const date=document.createElement("span"); date.textContent=row.last?.createdAt ? new Date(row.last.createdAt.seconds*1000).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"}) : "";
    meta.append(date); card.append(avatar,main,meta); card.addEventListener("click",()=>openChat(row.id,row.other)); list.append(card);
  });
}
async function loadContacts(filter="") {
  try {
    const snap = await getDocs(collection(db,"users"));
    usersCache = snap.docs.map(d=>d.data()).filter(u=>u.uid!==currentUser.uid);
    const list=$("contactList"); list.innerHTML="";
    const found=usersCache.filter(u=>(u.displayName||"").toLowerCase().includes(filter.toLowerCase()) || (u.email||"").toLowerCase().includes(filter.toLowerCase()));
    if (!found.length) { list.innerHTML='<div class="empty-state">Aucun autre utilisateur trouvé.</div>'; return; }
    found.forEach(u=>{
      const card=document.createElement("button");card.className="chat-card";
      const av=document.createElement("div");av.className="avatar";av.textContent=(u.displayName||"N").slice(0,1).toUpperCase();
      const main=document.createElement("div");main.className="chat-main";
      const name=document.createElement("div");name.className="chat-title";name.textContent=u.displayName||"Utilisateur";
      const email=document.createElement("div");email.className="chat-preview";email.textContent=u.email||"";
      main.append(name,email);card.append(av,main);card.addEventListener("click",()=>createChat(u));list.append(card);
    });
  } catch(e) { toast("Contacts : "+friendlyError(e)); }
}
async function createChat(other) {
  try {
    const q=query(collection(db,"chats"),where("members","array-contains",currentUser.uid));
    const snap=await getDocs(q);
    const existing=snap.docs.find(d=>(d.data().members||[]).includes(other.uid));
    let id=existing?.id;
    if(!id) {
      const ref=doc(collection(db,"chats")); id=ref.id;
      await setDoc(ref,{members:[currentUser.uid,other.uid],createdAt:serverTimestamp(),createdBy:currentUser.uid});
    }
    openChat(id,other);
  } catch(e) { toast("Création discussion : "+friendlyError(e)); }
}
function openChat(id,other) {
  activeChatId=id; $("conversationName").textContent=other.displayName||"Discussion";
  showPanel("conversationPanel");
  if(stopMessages) stopMessages();
  stopMessages=onSnapshot(query(collection(db,"chats",id,"messages"),orderBy("createdAt","asc")),snap=>{
    const box=$("messages");box.innerHTML="";
    snap.forEach(d=>{
      const m=d.data(),el=document.createElement("div");el.className="message"+(m.senderId===currentUser.uid?" mine":"");
      const body=document.createElement("div");body.textContent=m.text||"";
      const time=document.createElement("time");time.textContent=m.createdAt?new Date(m.createdAt.seconds*1000).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"}):"";
      el.append(body,time);box.append(el);
    });
    box.scrollTop=box.scrollHeight;
  },e=>toast("Messages : "+friendlyError(e)));
}
$("messageForm").addEventListener("submit",async e=>{
  e.preventDefault();const text=$("messageInput").value.trim();
  if(!text||!activeChatId||!currentUser)return;
  $("messageInput").value="";
  try { await addDoc(collection(db,"chats",activeChatId,"messages"),{text,senderId:currentUser.uid,createdAt:serverTimestamp()}); }
  catch(err){$("messageInput").value=text;toast("Envoi : "+friendlyError(err));}
});
$("closeConversation").addEventListener("click",()=>{if(stopMessages)stopMessages();showPanel("messagingPanel");});
$("addContactBtn").addEventListener("click",()=>{if(!currentUser)return toast("Connecte-toi d'abord.");showPanel("contactsPanel");loadContacts();});
$("backToChats").addEventListener("click",()=>showPanel("messagingPanel"));
$("contactSearch").addEventListener("input",e=>loadContacts(e.target.value));
$("settingsBtn").addEventListener("click",()=>{if(!currentUser)return toast("Connecte-toi d'abord.");showPanel("settingsPanel");});
$("settingsBack").addEventListener("click",()=>showPanel("messagingPanel"));
$("logoutBtn").addEventListener("click",async()=>{try{await signOut(auth);}catch(e){toast(friendlyError(e));}});
$("searchBtn").addEventListener("click",()=>{$("searchStrip").hidden=!$("searchStrip").hidden;if(!$("searchStrip").hidden)$("searchInput").focus();});
$("searchInput").addEventListener("input",e=>{const term=e.target.value.toLowerCase();document.querySelectorAll("#chatList .chat-card").forEach(c=>c.hidden=!c.textContent.toLowerCase().includes(term));});
$("chatFilter").addEventListener("change",()=>toast("Filtre : "+$("chatFilter").selectedOptions[0].text));
$("aiButton").addEventListener("click",()=>toast("NEXALI AI : l'interface est prête. Le service IA sera connecté dans une prochaine étape."));
$("promoBtn").addEventListener("click",()=>toast("Bienvenue dans NEXALI."));
document.querySelectorAll(".nav-item").forEach(btn=>btn.addEventListener("click",()=>{
  document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b===btn));
  const tab=btn.dataset.tab;
  if(tab==="chats")showPanel("messagingPanel");
  else if(tab==="tools")showPanel("settingsPanel");
  else toast(tab==="calls"?"Les appels seront ajoutés dans une prochaine version.":"Les statuts seront ajoutés dans une prochaine version.");
}));
