from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--force-webrtc-ip-handling-policy=default','--allow-loopback-in-peer-connection'])
    pg = br.new_context(permissions=['microphone']).new_page(); pg.goto('http://localhost:3000/creditos')
    print(pg.evaluate("""async () => { const s = await navigator.mediaDevices.getUserMedia({audio:true});
      const a = new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]}), b = new RTCPeerConnection(); const c=[];
      a.onicecandidate = e => { if (e.candidate) { c.push(e.candidate.candidate.slice(0,60)); b.addIceCandidate(e.candidate); } };
      b.onicecandidate = e => e.candidate && a.addIceCandidate(e.candidate);
      s.getTracks().forEach(t => a.addTrack(t, s));
      await a.setLocalDescription(await a.createOffer()); await b.setRemoteDescription(a.localDescription);
      await b.setLocalDescription(await b.createAnswer()); await a.setRemoteDescription(b.localDescription);
      await new Promise(r => setTimeout(r, 4000)); return [a.connectionState, a.iceGatheringState, c]; }"""))
    br.close()
