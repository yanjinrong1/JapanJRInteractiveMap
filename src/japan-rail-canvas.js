// Leaflet 1.9's Canvas._update rounds every DPR above 1 up to 2. Retain
// Leaflet's CSS-pixel bounds and hit testing, scaling only the backing store.
export function railCanvasClass(L) {
  return L.Canvas.extend({
    options: {padding: .1},
    _update() {
      if (this._map._animatingZoom && this._bounds) return;
      L.Renderer.prototype._update.call(this);
      const canvas=this._container;
      const {x,y}=this._bounds.getSize();
      const ratio=Math.min(2,Math.max(1,window.devicePixelRatio||1));
      const width=Math.round(x*ratio), height=Math.round(y*ratio);
      const origin=this._bounds.min;
      L.DomUtil.setPosition(canvas,origin);
      // Reassigning even an unchanged dimension clears and resets the buffer.
      // Canvas._updatePaths already clears it on a normal moveend.
      if (canvas.width!==width) canvas.width=width;
      if (canvas.height!==height) canvas.height=height;
      canvas.style.width=x+'px';
      canvas.style.height=y+'px';
      const sx=x?width/x:1, sy=y?height/y:1;
      this._ctx.setTransform(sx,0,0,sy,-origin.x*sx,-origin.y*sy);
      this.fire('update');
    },
  });
}
