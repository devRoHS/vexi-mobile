const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.extraNodeModules = {
  buffer: require.resolve('buffer/'),
};

// USB adb reverse는 PC의 127.0.0.1(IPv4)로 포워딩 — ::1 전용 바인딩이면 앱 로드 실패
config.server = {
  ...config.server,
  host: '127.0.0.1',
};

module.exports = config;
