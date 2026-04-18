import { Router } from "express";
import emailRouter from "./communication/email";
import smsRouter from "./communication/sms";

const router = Router();

router.use("/email", emailRouter);
router.use("/sms", smsRouter);

export default router;