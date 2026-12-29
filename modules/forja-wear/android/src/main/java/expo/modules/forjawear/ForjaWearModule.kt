package expo.modules.forjawear

import android.content.Context
import com.google.android.gms.wearable.MessageClient
import com.google.android.gms.wearable.MessageEvent
import com.google.android.gms.wearable.PutDataMapRequest
import com.google.android.gms.wearable.Wearable
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Puente con la app de FORJA en el reloj (Wear OS).
 * - Teléfono → reloj: el estado del entrenamiento se guarda como DataItem en /forja/state.
 *   Es persistente: el reloj lo lee aunque abra la app después.
 * - Reloj → teléfono: mensajes en /forja/action (serie hecha, saltar descanso, +15 s, etc.),
 *   que llegan a JS como el evento onWatchMessage mientras la app está abierta.
 * Los dos lados tienen que tener el mismo applicationId (com.forja.app) y la misma firma.
 */
class ForjaWearModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw IllegalStateException("Sin contexto de Android")

  private val listener = MessageClient.OnMessageReceivedListener { event: MessageEvent ->
    if (event.path.startsWith("/forja/")) {
      sendEvent("onWatchMessage", mapOf(
        "path" to event.path,
        "data" to String(event.data, Charsets.UTF_8),
        "from" to event.sourceNodeId,
      ))
    }
  }

  override fun definition() = ModuleDefinition {
    Name("ForjaWear")
    Events("onWatchMessage")

    OnStartObserving {
      Wearable.getMessageClient(context).addListener(listener)
    }

    OnStopObserving {
      Wearable.getMessageClient(context).removeListener(listener)
    }

    /** Relojes conectados: [{ id, name, nearby }]. Vacío si no hay ninguno o no hay Wear OS. */
    AsyncFunction("connectedWatches") { promise: Promise ->
      Wearable.getNodeClient(context).connectedNodes
        .addOnSuccessListener { nodes ->
          promise.resolve(nodes.map { mapOf("id" to it.id, "name" to it.displayName, "nearby" to it.isNearby) })
        }
        .addOnFailureListener { promise.resolve(emptyList<Map<String, Any>>()) }
    }

    /** Publica el estado del entrenamiento (JSON). */
    AsyncFunction("setState") { json: String, promise: Promise ->
      val request = PutDataMapRequest.create("/forja/state").apply {
        dataMap.putString("json", json)
        // Cambia siempre, así el reloj recibe el aviso aunque el JSON sea igual.
        dataMap.putLong("at", System.currentTimeMillis())
      }.asPutDataRequest().setUrgent()
      Wearable.getDataClient(context).putDataItem(request)
        .addOnSuccessListener { promise.resolve(true) }
        .addOnFailureListener { e -> promise.reject("ERR_WEAR_STATE", e.message ?: "No se pudo mandar al reloj", e) }
    }

    /** Manda un mensaje a todos los relojes conectados. Devuelve a cuántos llegó. */
    AsyncFunction("send") { path: String, json: String, promise: Promise ->
      Wearable.getNodeClient(context).connectedNodes
        .addOnSuccessListener { nodes ->
          if (nodes.isEmpty()) {
            promise.resolve(0)
            return@addOnSuccessListener
          }
          var pending = nodes.size
          var ok = 0
          for (node in nodes) {
            Wearable.getMessageClient(context).sendMessage(node.id, path, json.toByteArray(Charsets.UTF_8))
              .addOnCompleteListener { task ->
                if (task.isSuccessful) ok++
                pending--
                if (pending == 0) promise.resolve(ok)
              }
          }
        }
        .addOnFailureListener { promise.resolve(0) }
    }
  }
}
