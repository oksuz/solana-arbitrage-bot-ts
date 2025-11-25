// eslint-disable-next-line @typescript-eslint/no-explicit-any
const error = (error: any) => {
  return {
    name: error?.name,
    message: error?.message,
    stack: error?.stack,
  };
};

export { error };
