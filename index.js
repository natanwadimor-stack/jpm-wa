const { makeWASocket, useMultiFileAuthState, DisconnectReason } = require("@whiskeysockets/baileys");
const qrcode = require("qrcode-terminal");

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
    const text = `Halo sayang 😍\n\nSelamat datang di grup Excellent Area!\n\nKamu baru aja join grup kita, makasih ya beb!\n\nMau liat Asupan terbaru? Buka website kita ya:\nhttps://excellentarea.vercel.app\n\nAtau mau premium? Chat owner ya!`;
    try {
      await sock.sendMessage(userId, { text });
      sentUsers.add(userId);
      sentToday++;
      console.log(`JPM terkirim ke ${userId} | ${sentToday}/${MAX_PER_DAY}`);
    } catch (e) {
      console.log("Gagal JPM:", e.message);
    }
    await new Promise(r => setTimeout(r, randomDelay()));
  }
  isSending = false;
}
async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState("auth");
  const sock = makeWASocket({ auth: state, printQRInTerminal: false });
  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      console.log("Scan QR ini ya sayang:");
      qrcode.generate(qr, { small: true });
    }
    if (connection === "close") {
      const shouldReconnect = lastDisconnect.error?.output?.statusCode !== DisconnectReason.loggedOut;
      if (shouldReconnect) startBot();
    }
    if (connection === "open") console.log("Bot WhatsApp JPM Anti-Spam online sayang 😍");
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
