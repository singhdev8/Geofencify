import { useCallback, useEffect, useRef, useState } from "react";

/** Camera and microphone preview that can be switched off from code. */
export default function useCamera() {
  const [stream, setStream] = useState(null);
  const streamRef = useRef(null);
  const videoRef = useRef(null);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setStream(null);
  }, []);

  async function start() {
    if (streamRef.current) return;
    try {
      streamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      setStream(streamRef.current);
    } catch {
      alert("Could not open the camera or microphone. Check the browser permissions.");
    }
  }

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream;
  }, [stream]);

  useEffect(() => stop, [stop]);

  return { active: Boolean(stream), videoRef, start, stop };
}
