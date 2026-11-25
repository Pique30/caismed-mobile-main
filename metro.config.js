const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Evita loops do indicador azul "Refreshing..." no Expo/OneDrive causados por
// metadados locais (.expo, desktop.ini, arquivos temporários ou banco do backend).
// Todos os padrões usam as mesmas flags (sem /i) para compatibilidade com o Metro.
config.watchFolders = [];
config.resolver.blockList = [
  /\.expo[\\/].*/,
  /\.expo-check[\\/].*/,
  /desktop\.ini$/,
  /Desktop\.ini$/,
  /.*\.db(-journal|-wal|-shm)?$/,
  /.*\.sqlite3?$/,
  /.*\.tmp$/,
  /.*\.log$/,
];

module.exports = config;
