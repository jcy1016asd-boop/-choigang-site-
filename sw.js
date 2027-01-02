/* 최강미래철거 · (주)영인산업 — 설치형 웹앱(PWA) 서비스 워커 */
'use strict';

var CACHE_NAME = 'choigang-pwa-v18';
var CACHE_PREFIX = 'choigang-pwa-';

/* 설치 시 미리 받아 둘 핵심 파일 */
var PRECACHE_URLS = [
  './',
  'index.html',
  'blog.html',
  'dispatch.html',
  'dispatch.webmanifest',
  'privacy.html',
  'site.webmanifest',
  'logo.png',
  'favicon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-512-maskable.png',
  'icons/dispatch-icon-192.png',
  'icons/dispatch-icon-512.png',
  'icons/dispatch-icon-512-maskable.png',
  'images/dispatch-logo.png'
];

/* 설치: 핵심 파일 프리캐시 후 새 워커 바로 활성화 */
self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(PRECACHE_URLS.map(function (url) {
        return new Request(url, { cache: 'reload' });
      }));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

/* 활성화: 이전 버전 캐시 정리 후 페이지 제어 시작 */
self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key.indexOf(CACHE_PREFIX) === 0 && key !== CACHE_NAME) {
          return caches.delete(key);
        }
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

/* 요청 처리 */
self.addEventListener('fetch', function (event) {
  var req = event.request;

  /* GET 요청만 처리 (POST 등은 그대로 통과) */
  if (req.method !== 'GET') return;

  var url;
  try {
    url = new URL(req.url);
  } catch (err) {
    return;
  }

  /* 외부 출처 요청(전화·지도·폰트 CDN 등)은 직접 가게 두기 */
  if (url.origin !== self.location.origin) return;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  /* HTML 문서(페이지 이동): 네트워크 우선 → 오프라인이면 캐시된 index.html */
  var isHTML = req.mode === 'navigate' ||
    (req.headers.get('accept') || '').indexOf('text/html') !== -1;

  if (isHTML) {
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(req, copy);
          });
        }
        return res;
      }).catch(function () {
        return caches.match(req, { ignoreSearch: true }).then(function (hit) {
          return hit || caches.match('index.html');
        });
      })
    );
    return;
  }

  /* 동일 출처 정적 자산: 캐시 우선 + 백그라운드에서 최신본 갱신 */
  event.respondWith(
    caches.match(req).then(function (cached) {
      var network = fetch(req).then(function (res) {
        if (res && res.ok && (res.type === 'basic' || res.type === 'default')) {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(req, copy);
          });
        }
        return res;
      }).catch(function () {
        return cached;
      });

      if (cached) return cached;
      return network;
    })
  );
});
