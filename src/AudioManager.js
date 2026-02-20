import React, {useState, useEffect, useRef} from 'react';
import {
  View,
  Button,
  Text,
  PermissionsAndroid,
  Platform,
  FlatList,
  Alert,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Sound from 'react-native-sound';
import RNFS from 'react-native-fs';

/**
 * IMPORTANT:
 * react-native-audio-record crashes on iOS because it internally
 * calls new NativeEventEmitter(null).
 * We MUST lazy-load it ANDROID-ONLY.
 */
let AudioRecord = null;
if (Platform.OS === 'android') {
  AudioRecord = require('react-native-audio-record').default;
}

const options = {
  sampleRate: 44100,
  channels: 1,
  bitsPerSample: 16,
  audioSource: 6,
};

export default function AudioManager({navigation}) {
  const [recording, setRecording] = useState(false);
  const [recordings, setRecordings] = useState([]);
  const [playingPath, setPlayingPath] = useState(null);
  const [paused, setPaused] = useState(false);
  const [duration, setDuration] = useState(0);
  const [sending, setSending] = useState(false);

  const intervalRef = useRef(null);
  const soundRef = useRef(null);

  useEffect(() => {
    loadRecordings();
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (soundRef.current) {
        soundRef.current.stop(() => soundRef.current.release());
      }
    };
  }, []);

  const loadRecordings = async () => {
    try {
      const files = await RNFS.readDir(RNFS.DocumentDirectoryPath);
      const wavFiles = files
        .filter(f => f.name.endsWith('.wav'))
        .map(f => f.path)
        .sort((a, b) => b.localeCompare(a));
      setRecordings(wavFiles);
    } catch (e) {
      console.log('Error loading recordings:', e);
    }
  };

  const requestPermission = async () => {
    if (Platform.OS === 'android') {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    }
    return true;
  };

  const startRecording = async () => {
    if (Platform.OS !== 'android') {
      Alert.alert('Not supported', 'Recording is Android-only for now.');
      return;
    }

    const ok = await requestPermission();
    if (!ok) return;

    const fileName = `rec_${Date.now()}.wav`;
    AudioRecord.init({...options, wavFile: fileName});
    AudioRecord.start();

    setRecording(true);
    setDuration(0);

    intervalRef.current = setInterval(() => {
      setDuration(prev => prev + 1);
    }, 1000);
  };

  const stopRecording = async () => {
    if (Platform.OS !== 'android') return;

    const path = await AudioRecord.stop();
    clearInterval(intervalRef.current);
    setRecording(false);
    setDuration(0);
    setRecordings(prev => [path, ...prev]);
  };

  const playRecording = path => {
    if (playingPath === path && paused && soundRef.current) {
      soundRef.current.play();
      setPaused(false);
      return;
    }

    if (playingPath === path && soundRef.current && !paused) {
      soundRef.current.pause();
      setPaused(true);
      return;
    }

    if (soundRef.current) {
      soundRef.current.stop(() => soundRef.current.release());
    }

    const sound = new Sound(path, '', error => {
      if (error) {
        console.log('Failed to load sound:', error);
        return;
      }

      soundRef.current = sound;
      setPlayingPath(path);
      setPaused(false);

      sound.play(() => {
        sound.release();
        soundRef.current = null;
        setPlayingPath(null);
        setPaused(false);
      });
    });
  };

  const deleteRecording = path => {
    Alert.alert('Delete Recording', 'Are you sure?', [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await RNFS.unlink(path);
          setRecordings(prev => prev.filter(p => p !== path));

          if (playingPath === path && soundRef.current) {
            soundRef.current.stop(() => soundRef.current.release());
            soundRef.current = null;
            setPlayingPath(null);
            setPaused(false);
          }
        },
      },
    ]);
  };

  // 🔥 SEND AUDIO TO AI SERVER
  const sendToAI = async path => {
    try {
      setSending(true);

      const formData = new FormData();
      formData.append('audio', {
        uri: `file://${path}`,
        name: path.split('/').pop(),
        type: 'audio/wav',
      });

      const res = await fetch('http://192.168.1.7:3000/process/audio', {
        method: 'POST',
        body: formData,
      });

      const json = await res.json();
      // console.log(json);
      setSending(false);

      navigation.navigate('AIResultScreen', {
        transcript: json.transcript || '',
        summary: json.summary || '',
        tasks: json.tasks || [],
      });
    } catch (err) {
      console.error(err);
      setSending(false);
      Alert.alert('Error', 'Failed to process audio');
    }
  };

  const formatTime = seconds => {
    const m = Math.floor(seconds / 60)
      .toString()
      .padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const recordProgress = Math.min(duration / 60, 1);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Text style={styles.heading}>Audio Dashboard</Text>

        <Text style={styles.statusText}>
          {recording ? `Recording… ${formatTime(duration)}` : 'Idle'}
        </Text>

        {recording && (
          <View style={styles.waveContainer}>
            <View
              style={[styles.waveFill, {width: `${recordProgress * 100}%`}]}
            />
          </View>
        )}

        <Button
          title={recording ? 'Stop Recording' : 'Start Recording'}
          disabled={Platform.OS === 'ios'}
          onPress={recording ? stopRecording : startRecording}
        />

        {sending && (
          <View style={{marginTop: 12}}>
            <ActivityIndicator size="large" />
            <Text>Processing with AI…</Text>
          </View>
        )}

        <Text style={styles.subHeading}>Recordings</Text>

        <FlatList
          data={recordings}
          keyExtractor={item => item}
          style={{width: '100%', marginTop: 12}}
          renderItem={({item}) => {
            const fileName = item.split('/').pop();
            const isPlaying = playingPath === item;

            return (
              <View style={styles.recordingItem}>
                <Text style={{flex: 1}} numberOfLines={1}>
                  {fileName}
                </Text>
                <Button
                  title={
                    isPlaying ? (paused ? 'Resume' : 'Pause') : 'Play'
                  }
                  onPress={() => playRecording(item)}
                />
                <Button title="Send to AI" onPress={() => sendToAI(item)} />
                <Button title="Delete" onPress={() => deleteRecording(item)} />
              </View>
            );
          }}
          ListEmptyComponent={<Text>No recordings yet</Text>}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {flex: 1},
  container: {flex: 1, alignItems: 'center', padding: 16},
  heading: {fontSize: 20, fontWeight: 'bold', marginBottom: 12},
  subHeading: {fontSize: 16, fontWeight: 'bold', marginTop: 24},
  statusText: {marginBottom: 16, fontSize: 16},
  waveContainer: {
    height: 6,
    width: '100%',
    backgroundColor: '#ddd',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 12,
  },
  waveFill: {height: '100%', backgroundColor: '#4caf50'},
  recordingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 6,
    padding: 6,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 4,
  },
});
