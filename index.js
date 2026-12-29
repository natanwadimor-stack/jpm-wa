const { makeWASocket, useMultiFileAuthState, DisconnectReason } = require("@whiskeysockets/baileys");
const fs = require("fs");

const PHONE = "6281220628497";

const MAX_PER_DAY = 30;
const MIN_DELAY = 10000;
const MAX_DELAY = 20000;
let sentToday = 0;
let lastReset = new Date().toDateString();
const sentUsers = new Set();
const queue = [];
let isSending = false;

function randomDelay() {
  return Math.floor(Math.random() * (MAX_DELAY - MIN_DELAY) + MIN_DELAY);
}

function resetDaily() {
  const today = new Date().toDateString();
  if (today !== lastReset) {
    sentToday = 0;
    lastReset = today;
    sentUsers.clear();
  }
}

async function processQueue(sock) {
  if (isSending) return;
  isSending = true;
  while (queue.length > 0) {
    resetDaily();
    if (sentToday >= MAX_PER_DAY) break;
    const userId = queue.shift();
    if (sentUsers.has(userId)) continue;
    const text = `Halo semuanya\n\nSelamat datang di grup Excellent Area!\n\nTerima kasih sudah bergabung.\n\nUntuk melihat konten terbaru, silakan kunjungi website kami:\nhttps://excellentarea.vercel.app\n\nUntuk informasi premium, silakan hubungi admin.`;
    try {
      await sock.sendMessage(userId, { text });
      sentUsers.add(userId);
      sentToday++;
      console.log(`JPM terkirim ke ${userId} | ${sentToday}/${MAX_PER_DAY}`);
    } catch (e) {
      console.log("Gagal mengirim JPM:", e.message);
    }
    await new Promise(r => setTimeout(r, randomDelay()));
  }
  isSending = false;
}

async function startBot() {
  try {
    if (fs.existsSync("auth")) {
      fs.rmSync("auth", { recursive: true, force: true });
    }
  } catch (e) {}

  const { state, saveCreds } = await useMultiFileAuthState("auth");
  const sock = makeWASocket({ auth: state, printQRInTerminal: false });

  setTimeout(async () => {
    for (let i = 0; i < 10; i++) {
      try {
        const code = await sock.requestPairingCode(PHONE);
        console.log("KODE PAIRING KAMU: " + code);
        console.log("Masukkan kode tersebut di WhatsApp > Perangkat Tertaut > Tautkan dengan nomor telepon");
        break;
      } catch (e) {
        console.log("Mencoba pairing ulang... " + e.message);
        await new Promise(r => setTimeout(r, 5000));
      }
    }
  }, 5000);

  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect } = update;
    if (connection === "close") {
      console.log("Koneksi terputus, mencoba menyambung kembali...");
      setTimeout(startBot, 3000);
    }
    if (connection === "open") {
      console.log("Bot WhatsApp JPM Anti-Spam berhasil terhubung");
    }
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("group-participants.update", async (update) => {
    const { participants, action } = update;
    if (action !== "add") return;
    for (let participant of participants) queue.push(participant.id);
    processQueue(sock);
  });
}

startBot();
