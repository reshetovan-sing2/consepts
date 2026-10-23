'use strict';
document.documentElement.dataset.design = new URLSearchParams(location.search).get('style') === 'notes' ? 'notes' : 'type';
