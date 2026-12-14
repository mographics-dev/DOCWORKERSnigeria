document.addEventListener('DOMContentLoaded', function () {
  // More videos to follow — append new { id, title } entries as they're sent.
  var VIDEOS = [
    { id: 'ls9oMOON3R0', title: 'Dockworkers Branch Election Pt1' },
    { id: 'mfYU35Mas-Q', title: 'Dockworkers Branch Election Pt2' },
    { id: 'pVSQHGG6FSU', title: 'Dockworkers District Election - Apapa District One' },
    { id: '9Sk0eWbmEJc', title: 'Dockworkers District Election - Apapa District Three' },
    { id: 'iFPRQcXVs4U', title: 'Dockworkers District Election - Apapa District Two' },
    { id: 'gARMQWdUxnQ', title: 'Dockworkers District Election - Haulage District' },
    { id: 'uGcfdgfHm7k', title: 'Dockworkers District Election - Ikorodu District' },
    { id: 'F77aZx6GZ1w', title: 'Dockworkers District Election - Barge Bonded Terminal' },
    { id: 'PIs3l-NZTzk', title: 'Dockworkers District Election - Jetty District' },
    { id: 'nHYpn5NYSUE', title: 'Dockworkers District Election - Lekki District One' },
    { id: '7KC4oQD5o68', title: 'Dockworkers District Election - Lekki District Two' },
    { id: 'CzUXb4rOXDU', title: 'Dockworkers District Election - Pool District' },
    { id: 'WQ0dJa6jixM', title: 'Dockworkers District Election - Ptml District' },
    { id: 'KuArUXbtD2Q', title: 'Dockworkers District Election - Tin Can District One' },
    { id: '0SO8ZuszaZY', title: 'Dockworkers District Election - Tin Can District Two' }
  ];

  var PLAY_ICON_SVG = '<svg viewBox="0 0 68 48" width="100%" height="100%" aria-hidden="true">' +
    '<path d="M34 2c-7 0-24 .6-28.3 1.9C3 4.7 1.3 6.5.6 9.2 0 12 0 24 0 24s0 12 .6 14.8c.7 2.7 2.4 4.5 5.1 5.3C10 45.4 34 46 34 46s24-.6 28.3-1.9c2.7-.8 4.4-2.6 5.1-5.3.6-2.8.6-14.8.6-14.8s0-12-.6-14.8c-.7-2.7-2.4-4.5-5.1-5.3C58 2.6 41 2 34 2z" fill="#ffffff" opacity="0.92"></path>' +
    '<path d="M27 34.5V13.5L46 24 27 34.5z" fill="#026bb7"></path>' +
    '</svg>';

  var inner = document.getElementById('videoCarouselInner');
  var thumbstrip = document.getElementById('videoThumbstrip');
  var carouselEl = document.getElementById('videoCarousel');

  if (!inner || !thumbstrip || !carouselEl) {
    return;
  }

  var thumbItems = [];
  var slideFrames = [];

  function loadVideo(video, frame) {
    var iframe = document.createElement('iframe');
    iframe.src = 'https://www.youtube.com/embed/' + video.id + '?autoplay=1&rel=0';
    iframe.title = video.title;
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
    iframe.allowFullscreen = true;
    iframe.frameBorder = '0';
    frame.innerHTML = '';
    frame.appendChild(iframe);
  }

  function stopVideo(video, frame) {
    if (!frame.querySelector('iframe')) {
      return;
    }
    frame.innerHTML = '';
    frame.appendChild(buildPlayButton(video, frame));
  }

  function buildPlayButton(video, frame) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'vid-play-btn';
    button.setAttribute('aria-label', 'Play video: ' + video.title);

    var thumb = document.createElement('img');
    thumb.className = 'vid-thumb';
    thumb.src = 'https://img.youtube.com/vi/' + video.id + '/hqdefault.jpg';
    thumb.alt = video.title + ' thumbnail';
    thumb.loading = 'lazy';

    var icon = document.createElement('span');
    icon.className = 'vid-play-icon';
    icon.innerHTML = PLAY_ICON_SVG;

    button.appendChild(thumb);
    button.appendChild(icon);
    button.addEventListener('click', function () {
      loadVideo(video, frame);
    });

    return button;
  }

  function buildSlide(video, isActive) {
    var slide = document.createElement('div');
    slide.className = 'carousel-item vid-slide' + (isActive ? ' active' : '');

    var frame = document.createElement('div');
    frame.className = 'vid-frame';
    frame.appendChild(buildPlayButton(video, frame));
    slide.appendChild(frame);

    var caption = document.createElement('p');
    caption.className = 'vid-caption';
    caption.textContent = video.title;
    slide.appendChild(caption);

    slideFrames.push({ video: video, frame: frame });

    return slide;
  }

  function setActiveThumb(index) {
    thumbItems.forEach(function (item, i) {
      item.classList.toggle('active', i === index);
    });

    var activeItem = thumbItems[index];
    if (activeItem && typeof activeItem.scrollIntoView === 'function') {
      activeItem.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }

  function buildThumb(video, index) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'vid-thumb-item' + (index === 0 ? ' active' : '');
    button.setAttribute('aria-label', 'Show video: ' + video.title);

    var img = document.createElement('img');
    img.className = 'vid-thumb-item-img';
    img.src = 'https://img.youtube.com/vi/' + video.id + '/mqdefault.jpg';
    img.alt = '';
    img.loading = 'lazy';

    var title = document.createElement('span');
    title.className = 'vid-thumb-item-title';
    title.textContent = video.title;

    button.appendChild(img);
    button.appendChild(title);
    button.addEventListener('click', function () {
      if (window.jQuery) {
        window.jQuery(carouselEl).carousel(index);
      }
      setActiveThumb(index);
    });

    return button;
  }

  VIDEOS.forEach(function (video, index) {
    inner.appendChild(buildSlide(video, index === 0));

    var thumb = buildThumb(video, index);
    thumbstrip.appendChild(thumb);
    thumbItems.push(thumb);
  });

  if (window.jQuery) {
    window.jQuery(carouselEl).on('slide.bs.carousel', function (event) {
      var leaving = slideFrames[event.from];
      if (leaving) {
        stopVideo(leaving.video, leaving.frame);
      }
    });

    window.jQuery(carouselEl).on('slid.bs.carousel', function (event) {
      setActiveThumb(event.to);
    });
  }
});
