import React from 'react';
import { View, Text, FlatList, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function AIResultScreen({ route }) {
  const { transcript, summary, tasks } = route.params;

  // console.log(route.params);

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.heading}>AI Processing Result</Text>

      <Text style={styles.label}>Transcript:</Text>
      <Text style={styles.text}>{transcript}</Text>

      <Text style={styles.label}>Summary:</Text>
      <Text style={styles.text}>{summary}</Text>

      <Text style={styles.label}>Tasks:</Text>
      <FlatList
        data={tasks}
        keyExtractor={(item, index) => index.toString()}
        renderItem={({ item }) => <Text style={styles.text}>- {item}</Text>}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  heading: { fontSize: 22, fontWeight: 'bold', marginBottom: 12 },
  label: { fontSize: 16, fontWeight: 'bold', marginTop: 12 },
  text: { fontSize: 16, marginTop: 4 },
});
