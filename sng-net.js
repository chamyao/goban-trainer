/* ================= Sit & Go with friends: people join and take the bots' seats =================
   The user: "can you make it so its multiplayer? like people can join and replace the bots".
   The host's page runs the tournament (sng.js, the only copy of the deck and everyone's cards); each friend's page
   joins by a link (#/sng/join/<code>), the browsers linked as friend games are (app.js Wire: straight between them, or
   by way of the PeerJS server when that can't open). A friend takes a bot's seat: before the start, or during the
   tournament from the next hand, with that seat's stack. The host sends each friend, after every action, the table
   as that friend may see it (their own cards, nobody else's until a showdown) and asks them for their decisions; a
   friend who leaves hands their seat back to its bot, and one who doesn't answer in 45 s checks or folds. */
const SNGNet = (() => {
  const PREFIX = "tczw-sng-", ID_KEY = "gt-sng-id";
  const myId = () => { try { let v = localStorage.getItem(ID_KEY); if (!v) { v = Math.random().toString(36).slice(2, 10); localStorage.setItem(ID_KEY, v); } return v; } catch { return "anon" + Math.random().toString(36).slice(2, 6); } };
  const code6 = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");
  const Peer0 = () => FriendPlay.lib().then(() => window.Peer);

  // ---------------------------------------------------------------- the host
  const host = {
    code: null, peer: null, links: new Map(),   // guest id -> link
    status: "",
    async open(code) {
      this.code = code || code6();
      const P = await Peer0();
      const peer = this.peer = new P(PREFIX + this.code, FriendPlay.opts());
      peer.on("error", e => { this.status = `Connection: ${e.type || e.message || e}`; SNG.refresh(); });
      peer.on("disconnected", () => { try { peer.reconnect(); } catch {} });
      await new Promise((ok, no) => { peer.on("open", ok); setTimeout(() => no(new Error("The connection server didn't answer.")), 15000); });
      Wire.listen(peer, link => {
        let gid = null;
        link.on("data", m => {
          if (!m || typeof m !== "object") return;
          if (m.t === "join") { gid = String(m.id || "").slice(0, 20); this.links.set(gid, link); SNG.netJoin(gid, String(m.name || "Guest").slice(0, 16)); }
          else if (m.t === "act" && gid) SNG.netAct(gid, m.ch);
        });
        link.on("close", () => { if (gid && this.links.get(gid) === link) { this.links.delete(gid); SNG.netLeave(gid); } });
      });
      this.status = "";
      return this.code;
    },
    send(gid, msg) { const l = this.links.get(gid); if (l && l.open) l.send(msg); },
    close() { for (const l of this.links.values()) try { l.close(); } catch {} this.links.clear(); if (this.peer) try { this.peer.destroy(); } catch {} this.peer = null; this.code = null; },
    link() { return `${location.origin}${location.pathname}#/sng/join/${this.code}`; },
  };

  // ---------------------------------------------------------------- a friend
  const guest = {
    peer: null, link: null, code: null, status: "", view: null,
    async join(code) {
      if (this.code === code && this.link && this.link.open) return;
      this.leave();
      this.code = code; this.status = "Connecting to the table…"; SNG.refresh();
      try {
        const P = await Peer0();
        const peer = this.peer = new P(undefined, FriendPlay.opts());
        peer.on("error", e => { if ((e.type || "") === "peer-unavailable") { this.status = "That table isn't open (the host's page may be closed)."; SNG.refresh(); } });
        await new Promise((ok, no) => { peer.on("open", ok); setTimeout(() => no(new Error("The connection server didn't answer.")), 15000); });
        const link = this.link = Wire.dial(peer, PREFIX + code);
        link.on("open", () => { this.status = ""; link.send({ t: "join", id: myId(), name: (typeof Sync !== "undefined" && Sync.username) || "Guest" }); SNG.refresh(); });
        link.on("data", m => { if (m && m.t === "view") { this.view = m.v; SNG.netView(m.v); } else if (m && m.t === "full") { this.status = "The table is full: every seat has a person in it."; SNG.refresh(); } });
        link.on("close", () => { if (this.link === link) { this.status = "The host left; the table has closed."; SNG.refresh(); } });
      } catch (e) { this.status = e.message || String(e); SNG.refresh(); }
    },
    act(no, ch) { if (this.link && this.link.open) this.link.send({ t: "act", no, ch }); },
    leave() { if (this.link) try { this.link.close(); } catch {} if (this.peer) try { this.peer.destroy(); } catch {} this.link = this.peer = null; this.view = null; this.code = null; },
  };
  return { host, guest, myId };
})();
