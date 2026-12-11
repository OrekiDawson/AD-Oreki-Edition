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
    onMouseDown(event) {
      if (this.resizePointerId === null) SplitPane.methods.onMouseDown.call(this, event);
    },
    onMouseMove(event) {
      if (this.resizePointerId === null) SplitPane.methods.onMouseMove.call(this, event);
    },
    onMouseUp(event) {
      if (this.resizePointerId === null) SplitPane.methods.onMouseUp.call(this, event);
    },
    startPointerResize(event) {
      if (event.pointerType === "mouse" || !event.isPrimary) return;
      event.preventDefault();
      // active 已由鼠标或另一支指针持有，当前触摸不可接管。
      if (this.active) return;
      this.splitHandle.setPointerCapture(event.pointerId);
      this.onMouseDown();
      this.resizePointerId = event.pointerId;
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
