import SplitPane from "../../../../modules/vue-split-pane.js";

const pointerHandlers = {
  pointerdown: "startPointerResize",
  pointermove: "movePointerResize",
  pointerup: "endPointerResize",
  pointercancel: "endPointerResize",
  lostpointercapture: "endPointerResize",
};

export default {
  name: "AutomatorSplitPane",
  extends: SplitPane,
  data: () => ({ resizePointerId: null }),
  mounted() {
    this.splitHandle = this.$el.querySelector(".splitter-pane-resizer");
    for (const [event, handler] of Object.entries(pointerHandlers)) {
      this.splitHandle.addEventListener(event, this[handler]);
    }
  },
  beforeDestroy() {
    for (const [event, handler] of Object.entries(pointerHandlers)) {
      this.splitHandle.removeEventListener(event, this[handler]);
    }
    this.releaseResizePointer();
  },
  methods: {
    startPointerResize(event) {
      // 鼠标沿用上游分栏行为，触控和触控笔使用指针捕获。
      if (event.pointerType === "mouse" || !event.isPrimary || this.resizePointerId !== null) return;
      event.preventDefault();
      this.splitHandle.setPointerCapture(event.pointerId);
      this.resizePointerId = event.pointerId;
      this.onMouseDown();
    },
    movePointerResize(event) {
      if (event.pointerId !== this.resizePointerId) return;
      const bounds = this.$el.getBoundingClientRect();
      const isVerticalDivider = this.split === "vertical";
      const extent = isVerticalDivider ? bounds.width : bounds.height;
      if (extent <= 0) return;
      const offset = isVerticalDivider ? event.clientX - bounds.left : event.clientY - bounds.top;
      const percent = Math.floor(offset / extent * 10000) / 100;
      if (percent > this.minPercent && percent < 100 - this.minPercent) this.percent = percent;
      this.$emit("resize", this.percent);
      this.hasMoved = true;
    },
    endPointerResize(event) {
      if (event.pointerId === this.resizePointerId) this.releaseResizePointer();
    },
    releaseResizePointer() {
      const pointerId = this.resizePointerId;
      if (pointerId === null) return;
      this.resizePointerId = null;
      this.onMouseUp();
      if (this.splitHandle.hasPointerCapture(pointerId)) this.splitHandle.releasePointerCapture(pointerId);
    },
  },
};
