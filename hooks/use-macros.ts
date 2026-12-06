"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useWebSocketUI } from "./use-websocketUI"
import { useToast } from "@/hooks/use-toast"
import { MacroData, WebSocketMessage } from "@/lib/types"

interface PendingChange {
  macroId: string
  macro: MacroData
  timestamp: number
}

export function useMacros(profileName: string) {
  const [macros, setMacros] = useState<MacroData[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const { send, once } = useWebSocketUI()
  const { toast } = useToast()

  const ensureMacroUUIDs = useCallback((macrosData: any[]): MacroData[] => {
    return macrosData.map((macro) => ({
      ...macro,
      id: macro.id || crypto.randomUUID(),
    }))
  }, [])

  const updateMacro = useCallback(
    (macroId: string, updates: Partial<Pick<MacroData, "enabled" | "loopMode">>) => {
      const macro = macros.find((m) => m.id === macroId)
      if (!macro) return

      const updatedMacro = { ...macro, ...updates }
      once("modifyMacro", {
        profile: profileName,
        action: "save",
        data: {
          macro: updatedMacro,
          overwrite: true
        },
      }, (data) => {
        if (data.success)
          setMacros((currentMacros) => currentMacros.map((m) => (m.id === macroId ? updatedMacro : m)))
        else
          toast({
            title: "Failed to update macro",
            description: "Please try again or relaunch the program and try again",
            variant: "destructive",
          })
      })
    },
    [macros],
  )

  const renameMacro = useCallback(
    (macroId: string, newName: string) => {
      const macro = macros.find((m) => m.id === macroId)
      if (!macro) return

      once("modifyMacro", {
        profile: profileName,
        action: "rename",
        data: {
          newName,
          oldName: macro.fileName,
        },
      }, (data) => {
        if (data.success)
          setMacros((currentMacros) => currentMacros.map((m) => (m.id === macroId ? { ...m, name: newName } : m)))
        else
          toast({
            title: "Failed to rename macro",
            description: "Please try again or relaunch the program and try again",
            variant: "destructive",
          })
      })
    },
    [macros, profileName, send],
  )

  const deleteMacro = useCallback(
    (macroId: string) => {
      const macro = macros.find((m) => m.id === macroId)
      if (!macro || !macroId) return

      send("modifyMacro", {
        profile: profileName,
        action: "delete",
        data: {
          name: macro.fileName,
          id: macroId
        }
      })

      setMacros((currentMacros) => currentMacros.filter((m) => m.id !== macroId))
    },
    [macros, profileName, send],
  )

  useEffect(() => {
    const handleMacros = (data: any[]) => {
      console.log(data)
      const macrosWithUUIDs = ensureMacroUUIDs(data)
      setMacros(macrosWithUUIDs)
      setIsLoading(false)
    }

    if (!profileName) return
    setIsLoading(true)
    once("getMacros", { profile: profileName }, handleMacros)
  }, [ensureMacroUUIDs, profileName])

  return {
    macros,
    isLoading,
    updateMacro,
    renameMacro,
    deleteMacro,
  }
}
