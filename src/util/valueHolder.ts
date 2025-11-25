type ValueHolderSetter<T> = (val: T) => T;
type ValueHolderGetter<T> = () => T;

interface ValueHolder<T> {
  get: ValueHolderGetter<T>;
  set: ValueHolderSetter<T>;
}

function valueHolder<T>(value?: T): ValueHolder<T> {
  let _val: T;
  if (value) {
    _val = value;
  }

  return {
    set: (val: T) => {
      _val = val;
      return val;
    },
    get: () => {
      return _val;
    },
  };
}

export default valueHolder;
