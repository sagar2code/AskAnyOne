import multer from "multer";
import { CloudinaryStorage } from "multer-storage-cloudinary";
import cloudinary from "../config/cloudinary.js";

const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: "askanyone",
    allowed_formats: ["jpg", "jpeg", "png"],
  },
});

export const upload = multer({ storage }); 

/*
upload is configured multer instance and it has plenty of fucntions like upload = {
   single(),
   array(),
   fields(),
   any()
}

CloudinaryStorage is from the multer-storage-cloudinary package. It is a custom multer storage engine. Normally multer saves files to your local disk, but when you replace the default storage with CloudinaryStorage, you are telling multer "instead of saving to disk, upload to Cloudinary instead."
So when upload.single("image") runs on an incoming request, internally this is what happens:

Multer intercepts the multipart form data and extracts the file bytes from the request
Instead of writing to disk, it hands those bytes to CloudinaryStorage
CloudinaryStorage calls the Cloudinary API using the credentials from config/cloudinary.js and uploads the file to the askanyone folder
Cloudinary responds with a result object that includes the public URL of the uploaded image
CloudinaryStorage puts that URL into req.file.path and puts the Cloudinary public ID into req.file.filename
Control passes to your controller where req.file.path is already the live Cloudinary URL like https://res.cloudinary.com/yourcloud/image/upload/v.../askanyone/filename.jpg


*/ 