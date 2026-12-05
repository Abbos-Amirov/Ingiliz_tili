import { Router } from "express";
import { sentenceChat, talkText, talkVoice, voiceChat } from "../controllers/chat.controller";
import { authMiddleware } from "../middleware/auth";
import { voiceUpload } from "../middleware/upload";

const router = Router();

router.post("/sentence", authMiddleware, sentenceChat);
router.post("/voice", authMiddleware, voiceUpload.single("audio"), voiceChat);
router.post("/talk", authMiddleware, talkText);
router.post("/talk/voice", authMiddleware, voiceUpload.single("audio"), talkVoice);

export default router;
