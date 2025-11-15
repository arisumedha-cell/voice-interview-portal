
/*
Client WebRTC logic
- Calls POST /session with payment_reference to receive ephemeral session.
- Uses the returned ephemeral token to perform SDP exchange with OpenAI Realtime.
- Plays remote audio into #remoteAudio and displays transcripts if available.
- Note: OpenAI realtime endpoint and exact SDP exchange may vary; adapt as needed per Realtime docs.
*/

async function startSession() {
  const paymentRef = document.getElementById("paymentRef").value.trim();
  if (!paymentRef) { alert("Please enter payment reference"); return; }
  document.getElementById("status").textContent = "Verifying payment...";
  try {
    const res = await fetch("/session", {
      method: "POST",
      headers: { "Content-Type":"application/json" },
      body: JSON.stringify({ payment_reference: paymentRef })
    });
    const data = await res.json();
    if (!data.ok) {
      alert("Payment verification failed: " + (data.error || "unknown"));
      document.getElementById("status").textContent = "Payment not verified";
      return;
    }
    document.getElementById("status").textContent = "Payment verified — starting WebRTC...";
    // data.session should include client_secret.value or similar ephemeral token structure
    const ephemeral = data.session?.client_secret?.value || data.session?.client_secret || data.session?.token || null;
    if (!ephemeral) {
      // If API returns full session object with other shapes, try to use it directly
      console.warn("Ephemeral token not found directly in response; passing session object instead.");
    }
    // Start WebRTC
    await startWebRTC(ephemeral, data.session);
  } catch (err) {
    console.error(err);
    alert("Error starting session: " + err.message);
  }
}

let pc = null;
let localStream = null;

async function startWebRTC(ephemeralToken, fullSession) {
  document.getElementById("interviewArea").style.display = "block";
  document.getElementById("status").textContent = "Connecting...";
  pc = new RTCPeerConnection();
  pc.ontrack = (evt) => {
    const audioEl = document.getElementById("remoteAudio");
    audioEl.srcObject = evt.streams[0];
    audioEl.autoplay = true;
  };

  pc.onconnectionstatechange = () => {
    console.log("pc state:", pc.connectionState);
    if (pc.connectionState === "connected") {
      document.getElementById("status").textContent = "Connected. Interview in progress.";
    }
  };

  try {
    localStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    localStream.getTracks().forEach(t => pc.addTrack(t, localStream));
  } catch (err) {
    alert("Microphone access required: " + err.message);
    return;
  }

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);

  // Send SDP to OpenAI Realtime endpoint using ephemeral token
  // The endpoint format and headers may vary; this is a typical flow:
  const model = fullSession?.model || "gpt-4o-realtime-preview";
  const endpoint = "https://api.openai.com/v1/realtime?model=" + encodeURIComponent(model);

  const resp = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + (ephemeralToken || ""),
      "Content-Type": "application/sdp"
    },
    body: offer.sdp
  });

  if (!resp.ok) {
    const txt = await resp.text();
    throw new Error("Realtime SDP exchange failed: " + txt);
  }
  const answerSdp = await resp.text();
  await pc.setRemoteDescription({ type: "answer", sdp: answerSdp });

  // Optionally open a data channel for transcripts (depends on OpenAI session); not implemented here.
  // You can capture audio or transcript events server-side if desired.

  document.getElementById("status").textContent = "Interview started. Speak when ready.";
}

// End interview
function endInterview() {
  if (pc) pc.close();
  if (localStream) {
    localStream.getTracks().forEach(t => t.stop());
  }
  document.getElementById("status").textContent = "Interview ended.";
}
