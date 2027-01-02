// Every shop kumix tracks. /api/stock?src=<key>, /api/history?src=<key>&id=<option id>
const SOURCES = {
  beatroad: require('./beatroad'),
  my1pick: require('./pick'),
};
const DEFAULT = 'beatroad';
const pick = src => SOURCES[src] ? src : DEFAULT;

module.exports = { SOURCES, DEFAULT, pick };
