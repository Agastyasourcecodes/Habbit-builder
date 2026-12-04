import express from "express";
import notesRoutes from "./Routes/notesRoutes.js";
import cors from "cors";
import path from "path";
import authRoutes from "./Routes/authRoutes.js";
import roadmapRoutes from "./Routes/roadmapRoutes.js";
import billingRoutes, { paymentWebhook } from "./Routes/billingRoutes.js";
import adminRoutes from "./Routes/adminRoutes.js";

import { connectDB } from "./config/db.js";
import dotenv from "dotenv"
import { validateAuthConfig } from "./config/auth.js";
// import ratelimiter from "./middleware/rateLimiter.js";
const app=express();
dotenv.config();
validateAuthConfig();

const PORT=process.env.PORT || 5001
const __dirname=path.resolve()

//middleware
if (process.env.NODE_ENV!=="production"){
app.use(cors(  {

  origin:"http://localhost:5173"
  }));
 
}

app.post("/api/billing/webhook", express.raw({ type: "application/json", limit: "256kb" }), paymentWebhook);
app.use(express.json());
// app.use(ratelimiter);

app.use("/api/auth", authRoutes);


app.use("/api/notes",notesRoutes);
app.use("/api/roadmaps", roadmapRoutes);
app.use("/api/billing", billingRoutes);
app.use("/api/admin", adminRoutes);

if (process.env.NODE_ENV === "production") {
  // Serve frontend build
  app.use(express.static(path.join(__dirname, "../frontend/dist")));

  // Catch-all to serve index.html for React routing
  app.get("*", (req, res) => {
    res.sendFile(path.join(__dirname, "../frontend/dist/index.html"));
  });
}



connectDB().then(()=>{


app.listen(PORT,()=>{
    console.log("Server started at port:",PORT)

});
  });



