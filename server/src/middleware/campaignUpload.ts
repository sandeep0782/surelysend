import multer from "multer";

export const campaignUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const extension = file.originalname
      .toLowerCase()
      .split(".")
      .pop();

    if (extension !== "xlsx" && extension !== "csv") {
      return cb(
        new Error("Only .xlsx and .csv files are allowed")
      );
    }

    cb(null, true);
  },
});
