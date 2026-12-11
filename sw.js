"use strict";

/* Pogoda PWA 1.16.3 — lekki service worker.
   Pliki aplikacji: cache-first z odświeżaniem w tle.
   Dane pogodowe: network-first, a przy braku sieci ostatnia zapisana odpowiedź. */

var CACHE_NAME = "pogoda-pwa-1.16.3";
var APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png"
];

self.addEventListener("install", function(event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function(cache) { return cache.addAll(APP_SHELL); })
      .then(function() { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(keys.map(function(key) {
        return key === CACHE_NAME ? null : caches.delete(key);
      }));
    }).then(function() { return self.clients.claim(); })
  );
});

function isWeatherApi(url) {
  return url.hostname === "api.open-meteo.com" ||
    url.hostname === "air-quality-api.open-meteo.com" ||
    url.hostname === "geocoding-api.open-meteo.com" ||
    url.hostname === "api.bigdatacloud.net";
}

self.addEventListener("fetch", function(event) {
  var request = event.request;
  if (request.method !== "GET") return;

  var url = new URL(request.url);

  if (isWeatherApi(url)) {
    event.respondWith(
      fetch(request).then(function(response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function(cache) { cache.put(request, copy); });
        }
        return response;
      }).catch(function() {
        return caches.match(request);
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).then(function(response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function(cache) { cache.put("./index.html", copy); });
        }
        return response;
      }).catch(function() {
        return caches.match("./index.html");
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(function(cached) {
      var network = fetch(request).then(function(response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function(cache) { cache.put(request, copy); });
        }
        return response;
      }).catch(function() { return cached; });
      return cached || network;
    })
  );
});
