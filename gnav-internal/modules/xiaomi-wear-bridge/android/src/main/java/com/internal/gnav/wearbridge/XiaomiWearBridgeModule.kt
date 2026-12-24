package com.internal.gnav.wearbridge

import android.content.Context
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class XiaomiWearBridgeModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("XiaomiWearBridge")

    Function("isSdkAvailable") {
      try {
        Class.forName("com.xiaomi.xms.wearable.Wearable")
        true
      } catch (_: Throwable) {
        false
      }
    }

    AsyncFunction("sendInterconnectPayload") { jsonPayload: String, promise: Promise ->
      val ctx: Context = appContext.reactContext ?: run {
        promise.resolve(false)
        return@AsyncFunction
      }

      try {
        val wearableCls = Class.forName("com.xiaomi.xms.wearable.Wearable")
        val getNodeApi = wearableCls.getMethod("getNodeApi", Context::class.java)
        val getMessageApi = wearableCls.getMethod("getMessageApi", Context::class.java)

        val nodeApi = getNodeApi.invoke(null, ctx)
        val messageApi = getMessageApi.invoke(null, ctx)

        val connectedNodesTask = nodeApi.javaClass.getMethod("getConnectedNodes").invoke(nodeApi)
        val addOnSuccess = connectedNodesTask.javaClass.methods.firstOrNull {
          it.name == "addOnSuccessListener" && it.parameterTypes.size == 1
        }

        if (addOnSuccess == null) {
          promise.resolve(false)
          return@AsyncFunction
        }

        val listenerType = addOnSuccess.parameterTypes[0]
        val proxy = java.lang.reflect.Proxy.newProxyInstance(
          listenerType.classLoader,
          arrayOf(listenerType)
        ) { _, method, args ->
          if (method.name == "onSuccess" && args != null && args.isNotEmpty()) {
            val nodes = args[0] as? List<*>
            if (nodes.isNullOrEmpty()) {
              promise.resolve(false)
            } else {
              val firstNode = nodes[0]!!
              val nodeId = firstNode.javaClass.getMethod("getId").invoke(firstNode) as String
              val bytes = jsonPayload.toByteArray(Charsets.UTF_8)
              val sendMethod = messageApi.javaClass.methods.firstOrNull {
                (it.name == "sendMessage" || it.name == "send") && it.parameterTypes.size == 2
              }
              if (sendMethod != null) {
                sendMethod.invoke(messageApi, nodeId, bytes)
                promise.resolve(true)
              } else {
                promise.resolve(false)
              }
            }
          }
          null
        }

        addOnSuccess.invoke(connectedNodesTask, proxy)
      } catch (_: Throwable) {
        promise.resolve(false)
      }
    }
  }
}
