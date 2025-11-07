const btn = document.getElementById("startBtn");

btn.onclick = async () => {
  const phone = phoneInput.value.trim();
  if (!phone) return alert("Утасны дугаараа оруулна уу");
  btn.disabled = true;
  btn.textContent = "Connecting...";
  console.log(phone);
  // 1. Серверээс ephemeral session key авах
  const tokenRes = await fetch("/session", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ phone }),
  });
  const tokenData = await tokenRes.json();
  const EPHEMERAL_KEY = tokenData.client_secret.value;

  // 2. WebRTC холболт үүсгэх
  const pc = new RTCPeerConnection();

  // 3. Хэрэглэгчийн микрофон → RTC руу холбох
  const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  micStream.getTracks().forEach((track) => pc.addTrack(track, micStream));

  // 4. Агентын дуу → Speaker рүү гаргах
  const audioEl = document.createElement("audio");
  audioEl.autoplay = true;
  pc.ontrack = (event) => {
    audioEl.srcObject = event.streams[0];
  };

  // 5. Data channel (text message авах боломж)
  const dc = pc.createDataChannel("oai-events");
  dc.onmessage = async (e) => {
    try {
      const event = JSON.parse(e.data);
      if (
        event.type != "response.audio_transcript.delta" &&
        event.type != "input_audio_buffer.speech_started" &&
        event.type != "input_audio_buffer.speech_stopped" &&
        event.type != "input_audio_buffer.committed" &&
        event.type != "response.audio.done" &&
        event.type != "rate_limits.updated" &&
        event.type != "output_audio_buffer.stopped" &&
        event.type != "response.done" &&
        event.type != "output_audio_buffer.started" &&
        event.type != "response.output_item.added" &&
        event.type != "conversation.item.created"
      ) {
        console.log("RAW event:", event);
      }
      const text =
        event.text ||
        event.content?.[0]?.text ||
        event.item?.content?.[0]?.text ||
        event.item?.content?.[0]?.transcript ||
        event.part?.text ||
        "";
      if (text) {
        console.log("RAW event:", event);
        console.log("text: ", text);
      }
      if (text.includes("send_sms")) {
        await fetch("/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "send_sms",
          }),
        });
        console.log(`💌 SMS илгээгдлээ`);
      }
    } catch (err) {
      console.error("Event parse error:", err);
    }
  };

  // 6. Offer үүсгэж, сервер рүү илгээх
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);

  const baseUrl = "https://api.openai.com/v1/realtime";
  const model = "gpt-4o-realtime-preview";
  const sdpResponse = await fetch(`${baseUrl}?model=${model}`, {
    method: "POST",
    body: offer.sdp,
    headers: {
      Authorization: `Bearer ${EPHEMERAL_KEY}`,
      "Content-Type": "application/sdp",
    },
  });

  const answer = { type: "answer", sdp: await sdpResponse.text() };
  await pc.setRemoteDescription(answer);

  btn.textContent = "🎙️ Яриа идэвхтэй...";
};
