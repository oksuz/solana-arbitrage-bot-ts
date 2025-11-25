export default (milis = 1000) =>
  new Promise((resolve) => {
    setTimeout(resolve, milis);
  });
