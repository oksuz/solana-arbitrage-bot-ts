class Mutex<T> {
  private values = new Set<T>();

  lock(value: T): MutexLock<T> {
    this.values.add(value);
    return new MutexLock(this, value);
  }

  isLocked(value: T): boolean {
    return this.values.has(value);
  }

  _unlock(value: T): void {
    this.values.delete(value);
  }
}

class MutexLock<T> {
  constructor(private readonly mutex: Mutex<T>, private readonly value: T) {}

  unlock(): MutexUnlock<T> {
    this.mutex._unlock(this.value);
    return new MutexUnlock<T>(this.value);
  }
}

class MutexUnlock<T> {
  constructor(public readonly value: T) {}
}

export default Mutex;

export { MutexLock, MutexUnlock };
