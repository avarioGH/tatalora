"use client"

import React, { useState } from "react"
import { cn } from "@/lib/utils"

interface BlurImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  wrapperClassName?: string
  fallback?: React.ReactNode
}

/**
 * Reserves exact image layout space and blurs-in smoothly on load
 * to eliminate cumulative layout shift (CLS) and jarring image pops.
 */
export function BlurImage({
  src,
  alt = "",
  className,
  wrapperClassName,
  fallback,
  onLoad,
  onError,
  ...props
}: BlurImageProps) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)

  if (!src || failed) {
    return (
      <div
        className={cn(
          "relative overflow-hidden bg-muted/40 flex items-center justify-center shrink-0",
          wrapperClassName
        )}
      >
        {fallback ?? null}
      </div>
    )
  }

  return (
    <div
      className={cn(
        "relative overflow-hidden bg-muted/40 shrink-0",
        wrapperClassName
      )}
    >
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-muted/70"
        />
      )}
      <img
        src={src}
        alt={alt}
        loading={props.loading ?? "lazy"}
        decoding={props.decoding ?? "async"}
        onLoad={(e) => {
          setLoaded(true)
          onLoad?.(e)
        }}
        onError={(e) => {
          setFailed(true)
          onError?.(e)
        }}
        className={cn(
          "w-full h-full transition-all duration-300 ease-out",
          loaded
            ? "opacity-100 blur-0 scale-100"
            : "opacity-0 blur-md scale-105",
          className
        )}
        {...props}
      />
    </div>
  )
}
