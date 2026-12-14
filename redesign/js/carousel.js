/**
 * Dependency-free scroll-snap carousel shared by the Presidents and Gallery
 * sections (and used as the base for the Videos carousel).
 *
 * The track is a native horizontally-scrolling, scroll-snapping element —
 * "prev"/"next" just scroll it by one page. An IntersectionObserver watches
 * which slide is actually visible so indicators/thumbnails and the video
 * auto-stop behavior stay in sync with user-driven scrolling (buttons,
 * touch swipe, or trackpad) rather than only button clicks.
 */
class Carousel {
  constructor({ track, prevBtn, nextBtn, indicators, thumbs, onChange, autoplay, interval }) {
    this.track = track;
    this.slides = Array.from(track.children);
    this.prevBtn = prevBtn || null;
    this.nextBtn = nextBtn || null;
    this.indicatorEls = indicators || [];
    this.thumbEls = thumbs || [];
    this.onChange = onChange || function () {};
    this.activeIndex = 0;

    this._bindControls();
    this._bindThumbs();
    this._observeSlides();

    if (autoplay) {
      this._interval = interval || 5000;
      this._bindAutoplayPause();
      this._startAutoplay();
    }
  }

  _startAutoplay() {
    this._timer = setInterval(() => this._advance(), this._interval);
  }

  _stopAutoplay() {
    clearInterval(this._timer);
  }

  _bindAutoplayPause() {
    this.track.addEventListener("mouseenter", () => this._stopAutoplay());
    this.track.addEventListener("mouseleave", () => this._startAutoplay());
    this.track.addEventListener("touchstart", () => this._stopAutoplay(), { passive: true });
  }

  _advance() {
    const atEnd = this.track.scrollLeft + this.track.clientWidth >= this.track.scrollWidth - 4;
    if (atEnd) {
      this.track.scrollTo({ left: 0, behavior: "smooth" });
    } else {
      this.page(1);
    }
  }

  _bindControls() {
    if (this.prevBtn) {
      this.prevBtn.addEventListener("click", () => this.page(-1));
    }
    if (this.nextBtn) {
      this.nextBtn.addEventListener("click", () => this.page(1));
    }
  }

  _bindThumbs() {
    this.thumbEls.forEach((thumb, index) => {
      thumb.addEventListener("click", () => this.goTo(index));
    });
  }

  page(direction) {
    this.track.scrollBy({ left: this.track.clientWidth * direction, behavior: "smooth" });
  }

  goTo(index) {
    const slide = this.slides[index];
    if (!slide) {
      return;
    }
    this.track.scrollTo({ left: slide.offsetLeft - this.track.offsetLeft, behavior: "smooth" });
  }

  _observeSlides() {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio > 0.6) {
            const index = this.slides.indexOf(entry.target);
            if (index !== -1 && index !== this.activeIndex) {
              this._setActive(index);
            }
          }
        });
      },
      { root: this.track, threshold: [0.6] }
    );
    this.slides.forEach((slide) => observer.observe(slide));
    this._observer = observer;
  }

  _setActive(index) {
    const previous = this.activeIndex;
    this.activeIndex = index;

    this.indicatorEls.forEach((dot, i) => dot.classList.toggle("is-active", i === index));
    this.thumbEls.forEach((thumb, i) => thumb.classList.toggle("is-active", i === index));

    const activeThumb = this.thumbEls[index];
    if (activeThumb && typeof activeThumb.scrollIntoView === "function") {
      activeThumb.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }

    this.onChange(index, previous);
  }
}

window.Carousel = Carousel;
