import { useCallback, useEffect, useRef, useState } from 'react'

/** Load on dependency changes or reload(). Loaders can accept an AbortSignal. */
export function useApi(loader, deps = []) {
  const latestLoader = useRef(loader)
  const [version, setVersion] = useState(0)
  const [state, setState] = useState({ data: undefined, error: null, loading: true })
  const reload = useCallback(() => setVersion((previous) => previous + 1), [])

  useEffect(() => {
    latestLoader.current = loader
  }, [loader])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    setState((previous) => ({ ...previous, error: null, loading: true }))

    async function load() {
      try {
        const data = await latestLoader.current(signal)
        if (!signal.aborted) setState({ data, error: null, loading: false })
      } catch (error) {
        if (!signal.aborted) setState({ data: undefined, error, loading: false })
      }
    }

    void load()
    return () => controller.abort()
    // The caller supplies the dependencies for its loader.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, ...deps])

  return { ...state, reload }
}

export default useApi
