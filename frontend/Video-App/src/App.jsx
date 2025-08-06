import { useRef, useState, useEffect } from "react";
import { Box, Button, TextField } from "@mui/material";
import {
  initSocket,
  startLocalStream,
  handleSignaling,
  cleanupResources
} from "./features/feat.js";

function App() {
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const [roomId, setRoomId] = useState("");
  const [joined, setJoined] = useState(false);
  const [position, setPosition] = useState({ x: 20, y: 20 });
  const [status, setStatus] = useState("");
  const [localMedia, setLocalMedia] = useState(null);
  const [remoteMedia, setRemoteMedia] = useState(null);

  useEffect(() => {
    if (!joined) return;
    
    const initialize = async () => {
      try {
        setStatus("Accessing camera...");
        const stream = await startLocalStream();
        
        if (stream) {
          setLocalMedia(stream);
          setStatus("Setting up signaling...");
          
          initSocket(roomId);
          handleSignaling(setRemoteMedia);
          
          setStatus("");
        } else {
          setStatus("Failed to access media devices");
          setJoined(false);
        }
      } catch (error) {
        console.error("Initialization error:", error);
        setStatus("Error initializing media");
        setJoined(false);
      }
    };
    
    initialize();
    
    return () => {
      if (joined) {
        cleanupResources();
      }
    };
  }, [joined]);

  
  useEffect(() => {
    if (localVideoRef.current && localMedia) {
      localVideoRef.current.srcObject = localMedia;
    }
  }, [localMedia]);

  
  useEffect(() => {
    if (remoteVideoRef.current && remoteMedia) {
      remoteVideoRef.current.srcObject = remoteMedia;
    }
  }, [remoteMedia]);

  const handleJoin = () => {
    if (!roomId.trim()) return;
    setStatus("Joining room...");
    setJoined(true);
  };

  const handleDrag = (e) => {
    if (!e.clientX || !e.clientY) return;
    setPosition({
      x: window.innerWidth - e.clientX,
      y: window.innerHeight - e.clientY
    });
  };

  return (
    <Box sx={{ 
      width: "100vw", 
      height: "100vh", 
      bgcolor: "#121212", 
      p: 2,
      overflow: "hidden",
      display: "flex",
      flexDirection: "column"
    }}>
      {!joined ? (
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            height: "100%",
            gap: 3,
            color: "white"
          }}
        >
          <h1>Video Chat App</h1>
          <TextField
            label="Room ID"
            variant="outlined"
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
            sx={{ 
              width: 300,
              "& .MuiInputBase-input": { color: "white" },
              "& .MuiInputLabel-root": { color: "white" },
              "& .MuiOutlinedInput-root": {
                "& fieldset": { borderColor: "#666" },
                "&:hover fieldset": { borderColor: "#aaa" },
                "&.Mui-focused fieldset": { borderColor: "#fff" }
              }
            }}
          />
          <Button 
            variant="contained" 
            onClick={handleJoin}
            disabled={!roomId.trim()}
            sx={{ width: 200, py: 1.5 }}
          >
            Join Room
          </Button>
          {status && <p>{status}</p>}
        </Box>
      ) : (
        <Box sx={{ 
          width: "100%", 
          height: "100%", 
          position: "relative",
          backgroundColor: "#000" 
        }}>
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            style={{
              width: "100%",
              height: "100%",
              backgroundColor: "#000"
            }}
          />
          
          <video
            ref={localVideoRef}
            autoPlay
            muted
            playsInline
            style={{
              position: "absolute",
              bottom: position.y,
              right: position.x,
              width: 200,
              height: 150,
              borderRadius: 8,
              border: "2px solid white",
              cursor: "move",
              zIndex: 1000,
              backgroundColor: "#333"
            }}
            draggable
            onDrag={handleDrag}
            onDragEnd={handleDrag}
          />
          
          <Box sx={{
            position: "absolute",
            top: 16,
            left: 16,
            color: "white",
            background: "rgba(0,0,0,0.5)",
            p: 1,
            borderRadius: 2
          }}>
            <p>Room: {roomId}</p>
            {status && <p>{status}</p>}
            {!remoteMedia && <p>Waiting for remote stream...</p>}
          </Box>
        </Box>
      )}
    </Box>
  );
}

export default App;