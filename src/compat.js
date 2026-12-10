/* BRASFC V2 · compatibilidade com navegadores e WebViews mais antigos (Android com WebView desatualizado,
 * iPhone com iOS 14/15). O build já rebaixa a sintaxe nova (||=, ??=, campos de classe); aqui entram só as
 * funções que faltam. Cada uma só é criada se o navegador não tiver a sua. */
(function () {
  'use strict';
  var define = function (target, name, value) {
    if (target && !(name in target)) Object.defineProperty(target, name, { value: value, writable: true, configurable: true });
  };
  var at = function (index) {
    var length = this.length >>> 0, i = Math.trunc(Number(index)) || 0;
    if (i < 0) i += length;
    return i < 0 || i >= length ? undefined : this[i];
  };
  define(Array.prototype, 'at', at);
  define(String.prototype, 'at', at);
  if (typeof Int8Array !== 'undefined') define(Object.getPrototypeOf(Int8Array.prototype), 'at', at);
  define(Array.prototype, 'findLast', function (test, self) {
    for (var i = this.length - 1; i >= 0; i--) if (test.call(self, this[i], i, this)) return this[i];
    return undefined;
  });
  define(Array.prototype, 'findLastIndex', function (test, self) {
    for (var i = this.length - 1; i >= 0; i--) if (test.call(self, this[i], i, this)) return i;
    return -1;
  });
  define(Object, 'hasOwn', function (object, key) { return Object.prototype.hasOwnProperty.call(Object(object), key); });
  define(String.prototype, 'replaceAll', function (search, replacement) {
    if (search instanceof RegExp) {
      if (!search.global) throw new TypeError('replaceAll precisa de uma RegExp com /g');
      return this.replace(search, replacement);
    }
    return this.replace(new RegExp(String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), replacement);
  });

  // structuredClone: cópia profunda de objetos, listas, Map, Set, Date, RegExp e typed arrays, com referências repetidas.
  if (typeof globalThis.structuredClone !== 'function') {
    globalThis.structuredClone = function structuredClone(value) {
      var seen = new Map();
      var copy = function (item) {
        if (item === null || typeof item !== 'object') {
          if (typeof item === 'function' || typeof item === 'symbol') throw new DOMException('Valor não pode ser clonado', 'DataCloneError');
          return item;
        }
        if (seen.has(item)) return seen.get(item);
        var out;
        if (item instanceof Date) out = new Date(item.getTime());
        else if (item instanceof RegExp) out = new RegExp(item.source, item.flags);
        else if (ArrayBuffer.isView(item)) out = new item.constructor(item);
        else if (item instanceof ArrayBuffer) out = item.slice(0);
        else if (item instanceof Map) { out = new Map(); seen.set(item, out); item.forEach(function (v, k) { out.set(copy(k), copy(v)); }); return out; }
        else if (item instanceof Set) { out = new Set(); seen.set(item, out); item.forEach(function (v) { out.add(copy(v)); }); return out; }
        else if (Array.isArray(item)) { out = new Array(item.length); seen.set(item, out); for (var i = 0; i < item.length; i++) if (i in item) out[i] = copy(item[i]); return out; }
        else {
          out = {};
          seen.set(item, out);
          var keys = Object.keys(item);
          for (var j = 0; j < keys.length; j++) out[keys[j]] = copy(item[keys[j]]);
          return out;
        }
        seen.set(item, out);
        return out;
      };
      return copy(value);
    };
  }

  // Web Animations: animation.finished e animation.ready só chegaram no Chrome 84.
  if (typeof Animation !== 'undefined' && !('finished' in Animation.prototype)) {
    var promises = new WeakMap();
    Object.defineProperty(Animation.prototype, 'finished', { configurable: true, get: function () {
      var animation = this, held = promises.get(animation);
      if (!held) {
        held = new Promise(function (resolve, reject) {
          if (animation.playState === 'finished') return resolve(animation);
          animation.addEventListener('finish', function () { resolve(animation); }, { once: true });
          animation.addEventListener('cancel', function () { reject(new DOMException('A animação foi cancelada', 'AbortError')); }, { once: true });
        });
        held.catch(function () { /* igual ao nativo, mas sem erro solto no console */ });
        promises.set(animation, held);
      }
      return held;
    } });
  }
  if (typeof Animation !== 'undefined' && !('ready' in Animation.prototype)) {
    Object.defineProperty(Animation.prototype, 'ready', { configurable: true, get: function () {
      var animation = this;
      return new Promise(function (resolve) { requestAnimationFrame(function () { resolve(animation); }); });
    } });
  }

  // Intl antigo (Chrome < 84, Safari < 14.1): só maximumFractionDigits abaixo do mínimo padrão dá RangeError.
  try { new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }); }
  catch (error) {
    var Native = Intl.NumberFormat, fix = function (options) {
      if (!options || options.maximumFractionDigits === undefined || options.minimumFractionDigits !== undefined) return options;
      var copy = Object.assign({}, options);
      copy.minimumFractionDigits = Math.min(Number(options.maximumFractionDigits) || 0, options.style === 'currency' ? 2 : 0);
      return copy;
    };
    var Patched = function NumberFormat(locales, options) { return new Native(locales, fix(options)); };
    Patched.prototype = Native.prototype;
    Patched.supportedLocalesOf = Native.supportedLocalesOf;
    Intl.NumberFormat = Patched;
    var toLocale = Number.prototype.toLocaleString;
    Number.prototype.toLocaleString = function (locales, options) { return toLocale.call(this, locales, fix(options)); };
  }

  if (typeof AbortSignal !== 'undefined' && typeof AbortController !== 'undefined') {
    define(AbortSignal, 'timeout', function (ms) {
      var controller = new AbortController();
      setTimeout(function () { controller.abort(); }, ms);
      return controller.signal;
    });
  }
  if (globalThis.crypto && typeof crypto.getRandomValues === 'function') {
    define(crypto, 'randomUUID', function () {
      var b = crypto.getRandomValues(new Uint8Array(16));
      b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
      var h = Array.prototype.map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join('');
      return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
    });
  }
})();
