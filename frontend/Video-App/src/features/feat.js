import { io } from "socket.io-client";

let socket = null;
let peerConnection = null;
let localStream = null;
let roomId = null;

const configuration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:global.stun.twilio.com:3478" }
  ],
};

export const initSocket = (room) => {
  if (!socket) {
    socket = io("http://localhost:4000");
    roomId = room;
    socket.emit("join-room", roomId);
  }
  return socket;
};

export const startLocalStream = async () => {
  try {
    localStream = await navigator.mediaDevices.getUserMedia({ 
      video: { width: 1280, height: 720 }, 
      audio: true 
    });
    return localStream;
  } catch (error) {
    console.error("Error accessing media devices:", error);
    return null;
  }
};

const createPeerConnection = (onRemoteStream) => {
  peerConnection = new RTCPeerConnection(configuration);
  
  localStream.getTracks().forEach(track => {
    peerConnection.addTrack(track, localStream);
  });
  
  peerConnection.onicecandidate = (e) => {
    if (e.candidate) {
      socket.emit("ice-candidate", { roomId, candidate: e.candidate });
    }
  };
  
  peerConnection.ontrack = (e) => {
    if (e.streams && e.streams[0]) {
      onRemoteStream(e.streams[0]);
    }
  };
  
  peerConnection.onconnectionstatechange = () => {
    console.log("Connection state:", peerConnection.connectionState);
  };
  
  return peerConnection;
};

export const createOffer = async (onRemoteStream) => {
  peerConnection = createPeerConnection(onRemoteStream);
  
  try {
    const offer = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offer);
    socket.emit("offer", { roomId, sdp: offer });
  } catch (error) {
    console.error("Error creating offer:", error);
  }
};

export const handleSignaling = (onRemoteStream) => {
  socket.on("create-offer", async () => {
    await createOffer(onRemoteStream);
  });

  socket.on("offer", async (sdp) => {
    peerConnection = createPeerConnection(onRemoteStream);
    
    try {
      await peerConnection.setRemoteDescription(new RTCSessionDescription(sdp));
      const answer = await peerConnection.createAnswer();
      await peerConnection.setLocalDescription(answer);
      socket.emit("answer", { roomId, sdp: answer });
    } catch (error) {
      console.error("Error handling offer:", error);
    }
  });

  socket.on("answer", async (sdp) => {
    if (peerConnection) {
      try {
        await peerConnection.setRemoteDescription(new RTCSessionDescription(sdp));
      } catch (error) {
        console.error("Error setting remote description:", error);
      }
    }
  });

  socket.on("ice-candidate", async (candidate) => {
    if (peerConnection && candidate) {
      try {
        await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (error) {
        console.error("Error adding ICE candidate:", error);
      }
    }
  });

  socket.on("waiting", () => {
    console.log("Waiting for another user...");
  });
};

export const cleanupResources = () => {
  if (peerConnection) {
    peerConnection.close();
    peerConnection = null;
  }
  if (localStream) {
    localStream.getTracks().forEach(track => track.stop());
    localStream = null;
  }
  if (socket) {
    socket.disconnect();
    socket = null;
  }
  roomId = null;
};