export function notify(userId) {
  window.dispatchEvent(new Event('deskhub:console'));
  if (typeof window.BroadcastChannel === 'function') {
    const channel = new BroadcastChannel('deskhub:console:' + userId);
    channel.postMessage('reload');
    channel.close();
  }
}
