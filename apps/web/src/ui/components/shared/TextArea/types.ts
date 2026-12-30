/** What the browser tells about a scrolled element. */
export type ScrollPosition = {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
};

export type ScrollHandle = {
  top: number;
  height: number;
};
