import TrackPlayer from 'react-native-track-player';
import { playbackService } from './src/audio/trackPlayerService';

// Register the background MediaSession / remote control service BEFORE app renders
TrackPlayer.registerPlaybackService(() => playbackService);

// Load Expo Router entry after playback service registration
require('expo-router/entry');
