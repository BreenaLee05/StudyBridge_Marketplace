import express from "express";
import cors from "cors";
import multer from "multer";
import { Storage } from "@google-cloud/storage";

const app = express();
app.use(cors());

const upload = multer({ storage: multer.memoryStorage() });
const storage = new Storage();
const bucket = storage.bucket(process.env.BUCKET_NAME);


app.post("/upload", upload.single("photo"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded (field name: photo)" });
  }

  const filename = `${Date.now()}-${req.file.originalname}`;
  const blob = bucket.file(filename);

  await blob.save(req.file.buffer, { contentType: req.file.mimetype });

  res.json({ url: `https://storage.googleapis.com/${bucket.name}/${filename}` });
});

const PORT = process.env.PORT || 8100;

app.listen(PORT, () => {
  console.log(`Listening on ${PORT}`);
});


/**
 * Test:
 * curl -X POST \
  -F "photo=@/Users/breena/Library/Mobile Documents/com~apple~CloudDocs/Mac Sync/Bachelor of Computer Science/Academics/Y3S1/FIT2095/Assignments/Assignment 3/tutor-photo-test.avif" \
  https://upload-service-545190473269.australia-southeast1.run.app/upload

  {"url":"https://storage.googleapis.com/34475699-studybridge-tutor-photos/1792132985018-tutor-photo-test.avif"}% 

 */