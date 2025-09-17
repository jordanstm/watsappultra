export async function sendAudio(page, contactName, audioPath) {
  await sendFile(page, contactName, audioPath);
}
