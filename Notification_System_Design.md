# Stage 1

## Notification Priority Inbox — System Design

### Objective
Display the top `n` most important unread notifications, ranked by a
combination of **type weight** and **recency**.

### Priority Score Formula
| Type      | Weight |
|-----------|--------|
| Placement | 3      |
| Result    | 2      |
| Event     | 1      |

**Recency Score** = `1 / (1 + ageInMinutes)` — newer notifications score closer to 1.

**Weights:** `W_type = 0.6`, `W_recency = 0.4`

### Maintaining Top-N Efficiently (Streaming / New Notifications)

A **Min-Heap of size N** is maintained at all times.

- When a new notification arrives, compute its score.
- If the heap has fewer than N items → push it.
- If the new score > heap minimum → pop the min, push the new one.
- This keeps the heap always holding the top N, with O(log N) per insert.

### Why a Min-Heap?
- O(log N) insertion and eviction.
- O(N log N) to build initially.
- Far more efficient than sorting the full list on every update (O(M log M)).

### API Used
`GET http://20.207.122.201/evaluation-service/notifications`