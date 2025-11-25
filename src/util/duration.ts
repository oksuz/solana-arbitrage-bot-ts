class DurationValue {
  constructor(private readonly ms: number) {}

  asMiliseconds() {
    return this.ms;
  }

  asSeconds() {
    return this.ms / 1000;
  }
}

class Duration {
  private constructor(private readonly start: number) {}

  static start() {
    return new Duration(Date.now());
  }

  elapsed() {
    return new DurationValue(Date.now() - this.start);
  }
}

export default Duration;
