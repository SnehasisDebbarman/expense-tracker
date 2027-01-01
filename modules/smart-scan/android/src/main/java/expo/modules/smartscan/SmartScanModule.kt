package expo.modules.smartscan

import android.app.Activity
import android.content.ClipData
import android.content.Intent
import android.net.Uri
import android.provider.MediaStore
import androidx.core.content.FileProvider
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.functions.Queues
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import java.io.File
import java.util.concurrent.Executors

class ScanFileProvider : FileProvider()

class SmartScanModule : Module() {
  private val requestCode = 43821
  private var pending: Promise? = null
  private var cameraFile: File? = null
  private var cameraUri: Uri? = null
  private val worker = Executors.newSingleThreadExecutor()

  override fun definition() = ModuleDefinition {
    Name("ExpenseSmartScan")
    AsyncFunction("scan") { camera: Boolean, promise: Promise ->
      val activity = appContext.currentActivity
      if (activity == null || pending != null) {
        promise.reject("SCAN_BUSY", "Scanner is not available right now.", null)
      } else {
        try {
          pending = promise
          val intent = if (camera) {
            val dir = File(activity.cacheDir, "smart-scan")
            dir.mkdirs()
            dir.listFiles()?.filter { System.currentTimeMillis() - it.lastModified() > 3600000 }?.forEach { it.delete() }
            val file = File.createTempFile("receipt-", ".jpg", dir)
            cameraFile = file
            val uri = FileProvider.getUriForFile(activity, activity.packageName + ".smartscan", file)
            cameraUri = uri
            Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
              putExtra(MediaStore.EXTRA_OUTPUT, uri)
              clipData = ClipData.newRawUri("receipt", uri)
              addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
            }
          } else {
            Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
              addCategory(Intent.CATEGORY_OPENABLE)
              type = "image/*"
              addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
          }
          activity.startActivityForResult(intent, requestCode)
        } catch (e: Exception) {
          pending = null
          cameraFile?.delete()
          cameraFile = null
          cameraUri = null
          promise.reject("SCAN_OPEN", "Could not open the camera or image picker.", e)
        }
      }
    }.runOnQueue(Queues.MAIN)

    OnActivityResult { activity, payload ->
      if (payload.requestCode == requestCode) {
        val promise = pending
        val file = cameraFile
        val uri = cameraUri ?: payload.data?.data
        pending = null
        cameraFile = null
        cameraUri = null
        if (promise == null || payload.resultCode != Activity.RESULT_OK || uri == null) {
          file?.delete()
          promise?.resolve(null)
        } else {
          val context = activity.applicationContext
          worker.execute {
            try {
              val image = InputImage.fromFilePath(context, uri)
              val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
              recognizer.process(image)
                .addOnSuccessListener { result -> promise.resolve(result.text) }
                .addOnFailureListener { error -> promise.reject("SCAN_OCR", "Could not read text in this image.", error) }
                .addOnCompleteListener { recognizer.close(); file?.delete() }
            } catch (e: Exception) {
              file?.delete()
              promise.reject("SCAN_IMAGE", "Could not read this image.", e)
            }
          }
        }
      }
    }
    OnDestroy {
      cameraFile?.delete()
      pending?.resolve(null)
      pending = null
      worker.shutdown()
    }
  }
}
