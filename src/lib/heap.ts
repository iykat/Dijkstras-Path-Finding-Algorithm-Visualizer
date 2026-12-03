/**
 * Binary min-heap keyed by a primary priority with an optional secondary
 * tie-breaker. Ties beyond that are resolved by insertion order so results
 * are deterministic.
 */
export class MinHeap {
  private nodes: number[] = [];
  private keys: number[] = [];
  private ties: number[] = [];
  private order: number[] = [];
  private counter = 0;

  get size() {
    return this.nodes.length;
  }

  push(node: number, priority: number, tieBreaker = 0) {
    this.nodes.push(node);
    this.keys.push(priority);
    this.ties.push(tieBreaker);
    this.order.push(this.counter++);
    this.siftUp(this.nodes.length - 1);
  }

  /** Removes and returns the node with the lowest priority. */
  pop(): number | undefined {
    if (this.nodes.length === 0) return undefined;
    const top = this.nodes[0];
    const last = this.nodes.length - 1;
    this.swap(0, last);
    this.nodes.pop();
    this.keys.pop();
    this.ties.pop();
    this.order.pop();
    this.siftDown(0);
    return top;
  }

  private less(a: number, b: number) {
    if (this.keys[a] !== this.keys[b]) return this.keys[a] < this.keys[b];
    if (this.ties[a] !== this.ties[b]) return this.ties[a] < this.ties[b];
    return this.order[a] < this.order[b];
  }

  private swap(a: number, b: number) {
    for (const arr of [this.nodes, this.keys, this.ties, this.order]) {
      const tmp = arr[a];
      arr[a] = arr[b];
      arr[b] = tmp;
    }
  }

  private siftUp(i: number) {
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!this.less(i, parent)) break;
      this.swap(i, parent);
      i = parent;
    }
  }

  private siftDown(i: number) {
    const n = this.nodes.length;
    for (;;) {
      const left = 2 * i + 1;
      const right = left + 1;
      let smallest = i;
      if (left < n && this.less(left, smallest)) smallest = left;
      if (right < n && this.less(right, smallest)) smallest = right;
      if (smallest === i) return;
      this.swap(i, smallest);
      i = smallest;
    }
  }
}
