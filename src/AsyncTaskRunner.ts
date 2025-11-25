import { EventEmitter } from 'events';

type AsyncTask = () => Promise<any>;

export default class AsyncTaskRunner extends EventEmitter {
  private running = 0;
  private queue: AsyncTask[] = [];
  private active = false;
  private hasStarted = false;

  constructor(private readonly size = 15) {
    super();
  }

  getPoolSize() {
    return this.size;
  }

  submit(task: AsyncTask) {
    this.queue.push(task);
    if (this.hasStarted && !this.active) {
      this.tick();
    }
  }

  start() {
    if (!this.hasStarted) {
      this.hasStarted = true;
      this.tick();
    }
  }

  private tick() {
    this.active = true;

    while (this.running < this.size && this.queue.length > 0) {
      const task = this.queue.shift();
      if (!task) break;

      this.running++;
      this.emit('taskStart');

      task()
        .catch(() => {})
        .finally(() => {
          this.running--;
          this.emit('taskComplete');
          if (this.queue.length > 0) {
            this.tick();
          } else if (this.running === 0) {
            this.active = false;
          }
        });
    }
  }
}
