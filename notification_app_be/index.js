const express = require("express");
const axios   = require("axios");
const cors    = require("cors");
const { Log, logger } = require("../logging-middleware/logger");

const app  = express();
const PORT = 4000;

app.use(cors({ origin: "http://localhost:3000" }));
app.use(express.json());
app.use(logger.middleware());

/* =========================================================
   🔥 AUTO TOKEN GENERATION
========================================================= */
async function getAuthToken() {
  try {
    const res = await axios.post(
      "http://20.207.122.201/evaluation-service/auth",
      {
        email: "vl0513@srmist.edu.in",
        name: "Vatsal Lath",
        rollNo: "RA2311028010009",
        accessCode: "QkbpxH",
        clientID: "f3bdb5d5-3b91-40f8-a02e-6bf2e5c2d634",
        clientSecret: "fGweEuwGzhbfwhjr",
      },
      {
        headers: { "Content-Type": "application/json" },
      }
    );

    return res.data.access_token;
  } catch (err) {
    console.log("❌ AUTH ERROR:", err.response?.data || err.message);
    throw err;
  }
}

/* =========================================================
   🔥 PRIORITY LOGIC
========================================================= */
const TYPE_WEIGHT = { Placement: 3, Result: 2, Event: 1 };
const W_TYPE = 0.6;
const W_RECENCY = 0.4;

function scoreNotification(n) {
  const weight  = TYPE_WEIGHT[n.Type] ?? 1;
  const ageMin  = (Date.now() - new Date(n.Timestamp).getTime()) / 60000;
  const recency = 1 / (1 + ageMin);
  return weight * W_TYPE + recency * W_RECENCY;
}

/* =========================================================
   🔥 MIN HEAP
========================================================= */
class MinHeap {
  constructor() { this.heap = []; }

  push(item) {
    this.heap.push(item);
    this._bubbleUp(this.heap.length - 1);
  }

  pop() {
    const top  = this.heap[0];
    const last = this.heap.pop();
    if (this.heap.length > 0) {
      this.heap[0] = last;
      this._sinkDown(0);
    }
    return top;
  }

  peek() { return this.heap[0]; }
  size() { return this.heap.length; }

  _bubbleUp(i) {
    while (i > 0) {
      const p = Math.floor((i - 1) / 2);
      if (this.heap[p].score <= this.heap[i].score) break;
      [this.heap[p], this.heap[i]] = [this.heap[i], this.heap[p]];
      i = p;
    }
  }

  _sinkDown(i) {
    const n = this.heap.length;
    while (true) {
      let smallest = i;
      const l = 2 * i + 1, r = 2 * i + 2;
      if (l < n && this.heap[l].score < this.heap[smallest].score) smallest = l;
      if (r < n && this.heap[r].score < this.heap[smallest].score) smallest = r;
      if (smallest === i) break;
      [this.heap[i], this.heap[smallest]] = [this.heap[smallest], this.heap[i]];
      i = smallest;
    }
  }
}

function getTopN(notifications, n = 10) {
  const heap = new MinHeap();

  for (const notif of notifications) {
    const scored = { ...notif, score: scoreNotification(notif) };

    if (heap.size() < n) {
      heap.push(scored);
    } else if (scored.score > heap.peek().score) {
      heap.pop();
      heap.push(scored);
    }
  }

  return heap.heap.sort((a, b) => b.score - a.score);
}

/* =========================================================
   🔥 FETCH FROM API
========================================================= */
async function fetchUpstream() {
  try {
    const token = await getAuthToken();

    const res = await axios.get(
      "http://20.207.122.201/evaluation-service/notifications",
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    return res.data.notifications ?? [];
  } catch (err) {
    console.log("❌ FETCH ERROR:", err.response?.data || err.message);
    throw err;
  }
}

/* =========================================================
   🔥 ROUTES
========================================================= */

// All notifications
app.get("/api/notifications", async (req, res) => {
  try {
    const notifications = await fetchUpstream();
    res.json({ notifications });
  } catch (err) {
    res.status(502).json({ error: "Failed to fetch notifications" });
  }
});

// ✅ FIXED PRIORITY ROUTE
app.get("/api/notifications/priority", async (req, res) => {
  try {
    const { n = 10 } = req.query;

    const notifications = await fetchUpstream();

    if (!notifications || notifications.length === 0) {
      return res.json({ notifications: [] });
    }

    const top = getTopN(notifications, parseInt(n));

    res.json({ notifications: top });

  } catch (err) {
    console.log("❌ PRIORITY ERROR:", err.message);
    res.status(502).json({ error: "Failed to fetch priority notifications" });
  }
});

// Logs proxy
app.post("/api/logs", async (req, res) => {
  try {
    const token = await getAuthToken();

    const { stack, level, package: pkg, message } = req.body;

    const result = await axios.post(
      "http://20.207.122.201/evaluation-service/logs",
      { stack, level, package: pkg, message },
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    res.json(result.data);

  } catch (err) {
    console.log("❌ LOG ERROR:", err.response?.data || err.message);
    res.status(502).json({ error: "Failed to send log" });
  }
});

/* =========================================================
   🔥 START SERVER
========================================================= */
app.listen(PORT, () => {
  console.log(`✅ Backend running at http://localhost:${PORT}`);
});