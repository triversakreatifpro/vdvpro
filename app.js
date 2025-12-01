import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth, signInAnonymously, onAuthStateChanged, updateProfile, signOut } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { getFirestore, collection, doc, onSnapshot, setDoc, updateDoc, increment, getDoc, query, serverTimestamp, addDoc } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// --- 1. CONFIGURATION ---
// Ganti ini dengan config Firebase milikmu sendiri jika dijalankan di local!
const firebaseConfig = typeof __firebase_config !== 'undefined' 
    ? JSON.parse(__firebase_config) 
    : { 
        apiKey: "API_KEY_KAMU", 
        authDomain: "PROJECT_ID.firebaseapp.com", 
        projectId: "PROJECT_ID", 
        storageBucket: "PROJECT_ID.appspot.com",
        messagingSenderId: "SENDER_ID",
        appId: "APP_ID"
      };

const appId = typeof __app_id !== 'undefined' ? __app_id : 'vdv-web-prod';

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let currentUser = null;
let hasVotedLocal = false;

// --- 2. GLOBAL FUNCTIONS (Available to HTML) ---
window.navigateTo = (pageId) => {
    // Hide all sections
    document.querySelectorAll('.page-section').forEach(el => el.classList.add('hidden'));
    // Show target section
    document.getElementById(pageId).classList.remove('hidden');
    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
    
    // Update Active Nav State
    document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
    // Simple logic to highlight buttons based on onclick attribute text
    const navBtns = Array.from(document.querySelectorAll('.nav-btn'));
    const activeBtn = navBtns.find(b => b.getAttribute('onclick').includes(pageId));
    if(activeBtn) activeBtn.classList.add('active');

    // Close mobile menu if open
    document.getElementById('mobile-menu').classList.add('hidden');

    // Trigger Icon Refresh
    if(window.lucide) window.lucide.createIcons();
    
    // Load specific data
    if(pageId === 'agendas') renderAgendaDetail('VR');
};

window.toggleMobileMenu = () => {
    const menu = document.getElementById('mobile-menu');
    menu.classList.toggle('hidden');
};

// --- 3. AUTH LOGIC ---
const updateAuthUI = (user) => {
    const desktopContainer = document.getElementById('auth-container');
    const mobileContainer = document.getElementById('mobile-auth-container');
    
    if (user && user.displayName) {
        // Logged In UI
        const html = `
            <div class="flex items-center gap-3 bg-black/20 px-4 py-1.5 rounded-full border border-amber-500/30">
                <div class="text-right">
                    <p class="text-xs text-amber-500 font-bold uppercase">Anggota</p>
                    <p class="text-sm text-white font-medium truncate max-w-[100px] leading-none">${user.displayName}</p>
                </div>
                <button onclick="handleLogout()" class="text-stone-400 hover:text-white transition p-1">
                    <i data-lucide="log-out" class="w-4 h-4"></i>
                </button>
            </div>
        `;
        desktopContainer.innerHTML = html;
        mobileContainer.innerHTML = `<button onclick="handleLogout()" class="w-full text-left px-4 py-3 bg-red-900/50 text-red-200 rounded-lg">Logout (${user.displayName})</button>`;
    } else {
        // Guest UI
        const html = `
            <button onclick="navigateTo('login')" class="bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 text-white px-6 py-2 rounded-full font-medium shadow-lg text-sm flex items-center">
                Login Area <i data-lucide="arrow-right" class="ml-1 w-4 h-4"></i>
            </button>
        `;
        desktopContainer.innerHTML = html;
        mobileContainer.innerHTML = `<button onclick="navigateTo('login')" class="mobile-nav-btn">Login Anggota</button>`;
    }
    if(window.lucide) window.lucide.createIcons();
};

window.handleLogin = async (e) => {
    e.preventDefault();
    const name = document.getElementById('login-name').value;
    if (!name) return;

    try {
        // Sign in anonymously then update profile
        if (!auth.currentUser) await signInAnonymously(auth);
        await updateProfile(auth.currentUser, { displayName: name });
        window.location.reload(); // Refresh to update state
    } catch (error) {
        alert("Login Gagal: " + error.message);
    }
};

window.handleLogout = async () => {
    await signOut(auth);
    window.location.reload();
};

// --- 4. AGENDA LOGIC ---
window.renderAgendaDetail = (type) => {
    const container = document.getElementById('agenda-content');
    
    // Update Sidebar Active State
    document.querySelectorAll('.agenda-btn').forEach(btn => {
        btn.classList.remove('bg-red-900', 'text-white', 'shadow-lg');
        btn.classList.add('bg-white', 'text-stone-600');
        if(btn.innerHTML.includes(type)) {
            btn.classList.remove('bg-white', 'text-stone-600');
            btn.classList.add('bg-red-900', 'text-white', 'shadow-lg');
        }
    });

    let html = '';
    
    if (type === 'VR') {
        html = `
            <h3 class="text-2xl font-bold text-red-900 mb-4 flex items-center"><i data-lucide="user-plus" class="mr-2"></i> Open Recruitment (VR)</h3>
            <p class="text-stone-600 mb-6">Bergabunglah dengan keluarga besar VDV. Pelajari hukum acara langsung dari praktiknya.</p>
            ${!currentUser || !currentUser.displayName 
                ? `<div class="bg-amber-50 border border-amber-200 p-4 rounded-xl flex gap-3 text-amber-800">
                     <i data-lucide="shield-alert"></i>
                     <div><strong>Akses Terbatas</strong><br>Silakan Login untuk mendaftar.</div>
                   </div>`
                : `<form onsubmit="registerAgenda(event, 'VR')" class="space-y-4 max-w-md">
                     <input type="text" id="vr-name" value="${currentUser.displayName}" readonly class="w-full bg-stone-100 border p-3 rounded-lg">
                     <input type="text" id="vr-nim" placeholder="Masukkan NIM" required class="w-full bg-white border p-3 rounded-lg focus:ring-2 focus:ring-red-900 outline-none">
                     <button type="submit" class="w-full bg-red-900 text-white py-3 rounded-lg font-bold hover:bg-red-800">Kirim Pendaftaran</button>
                   </form>`
            }
        `;
    } else if (type === 'VMCC') {
        html = `
            <div class="text-center py-12">
                <i data-lucide="gavel" class="w-16 h-16 text-stone-300 mx-auto mb-4"></i>
                <h3 class="text-xl font-bold text-stone-600">Pendaftaran Belum Dibuka</h3>
                <p class="text-stone-500">Pantau terus info VMCC tahun ini.</p>
            </div>
        `;
    } else {
        html = `
            <h3 class="text-2xl font-bold text-red-900 mb-4">Delegasi Nasional</h3>
            <div class="grid gap-4">
                <div class="bg-stone-50 p-4 rounded-xl border border-stone-200">
                    <h4 class="font-bold flex items-center"><i data-lucide="award" class="w-4 h-4 mr-2 text-amber-600"></i> Piala Soedarto (Undip)</h4>
                    <span class="text-xs bg-green-100 text-green-800 px-2 py-1 rounded mt-2 inline-block">Open Recruitment Delegasi</span>
                </div>
            </div>
        `;
    }

    container.innerHTML = html;
    if(window.lucide) window.lucide.createIcons();
};

window.registerAgenda = async (e, agenda) => {
    e.preventDefault();
    const nim = document.getElementById('vr-nim').value;
    try {
        await addDoc(collection(db, `artifacts/${appId}/public/data/registrations`), {
            agenda: agenda,
            name: currentUser.displayName,
            nim: nim,
            userId: currentUser.uid,
            timestamp: serverTimestamp()
        });
        alert("Pendaftaran Berhasil!");
    } catch(err) {
        alert("Error: " + err.message);
    }
};

// --- 5. MUBES VOTING LOGIC ---
const renderMubes = (candidates) => {
    const container = document.getElementById('mubes-content');
    const totalVotes = candidates.reduce((a, b) => a + b.votes, 0);

    if (!currentUser || !currentUser.displayName) {
        container.innerHTML = `
            <div class="text-center py-10">
                <i data-lucide="lock" class="w-12 h-12 text-stone-300 mx-auto mb-3"></i>
                <h3 class="font-bold text-stone-600">Akses Ditolak</h3>
                <p class="mb-4 text-sm text-stone-500">Login untuk memberikan suara.</p>
                <button onclick="navigateTo('login')" class="bg-amber-600 text-white px-6 py-2 rounded-full font-bold">Login</button>
            </div>`;
    } else {
        let html = '<div class="space-y-4">';
        
        if (hasVotedLocal) {
            html += `<div class="bg-green-100 text-green-800 p-3 rounded-lg text-center mb-4 flex items-center justify-center gap-2"><i data-lucide="check-circle" class="w-4 h-4"></i> Terima kasih sudah memilih!</div>`;
        }

        candidates.forEach(cand => {
            const percent = totalVotes > 0 ? ((cand.votes / totalVotes) * 100).toFixed(1) : 0;
            html += `
                <div class="relative bg-white border border-stone-200 rounded-xl p-6 hover:shadow-md transition overflow-hidden">
                    <div class="flex justify-between items-center relative z-10">
                        <div>
                            <h4 class="text-xl font-bold text-stone-900">${cand.name}</h4>
                            <p class="text-sm text-stone-500 italic">"${cand.vision}"</p>
                        </div>
                        ${hasVotedLocal 
                            ? `<div class="text-right"><div class="text-2xl font-bold text-red-900">${percent}%</div><div class="text-xs text-stone-500">${cand.votes} Suara</div></div>`
                            : `<button onclick="handleVote('${cand.id}')" class="bg-stone-900 text-white px-6 py-2 rounded-lg font-bold hover:bg-black transition">PILIH</button>`
                        }
                    </div>
                    ${hasVotedLocal ? `<div class="absolute bottom-0 left-0 h-1 bg-green-500 transition-all duration-1000" style="width: ${percent}%"></div>` : ''}
                </div>
            `;
        });
        html += '</div>';
        container.innerHTML = html;
    }
    if(window.lucide) window.lucide.createIcons();
};

window.handleVote = async (id) => {
    if (!currentUser || hasVotedLocal) return;
    try {
        await setDoc(doc(db, `artifacts/${appId}/public/data/votes`, currentUser.uid), { votedFor: id });
        await updateDoc(doc(db, `artifacts/${appId}/public/data/candidates`, id), { votes: increment(1) });
        // Local update handled by snapshot listener
    } catch(e) {
        alert("Gagal memilih: " + e.message);
    }
};

// --- 6. INITIALIZATION ---
// Listener Auth
onAuthStateChanged(auth, async (user) => {
    document.getElementById('loading-screen').classList.add('hidden');
    currentUser = user;
    updateAuthUI(user);

    if (user) {
        // Check Vote Status
        const voteSnap = await getDoc(doc(db, `artifacts/${appId}/public/data/votes`, user.uid));
        if (voteSnap.exists()) hasVotedLocal = true;
    }

    // Listener Mubes Data
    const q = query(collection(db, `artifacts/${appId}/public/data/candidates`));
    onSnapshot(q, (snapshot) => {
        if (snapshot.empty) {
            // Seeding data dummy
            const seeds = [
                { id: '1', name: 'Calon A', votes: 0, vision: 'VDV Maju' },
                { id: '2', name: 'Calon B', votes: 0, vision: 'Solidaritas' }
            ];
            seeds.forEach(c => setDoc(doc(db, `artifacts/${appId}/public/data/candidates`, c.id), c));
        } else {
            const candidates = snapshot.docs.map(d => ({id: d.id, ...d.data()}));
            renderMubes(candidates);
        }
    });
});

// Start Icon Render
if(window.lucide) window.lucide.createIcons();