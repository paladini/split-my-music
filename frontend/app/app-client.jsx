"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

const SUPPORTED_EXTENSIONS = ["mp3", "wav", "flac", "m4a", "aac", "ogg", "opus"];
const LIGHT_MODEL = "uvr_mdx_inst_hq_3";
const MODEL_STORAGE_KEY = "split-my-music:last-model-id";
const STAGE_ORDER = ["uploading", "preparing", "downloading_model", "separating", "exporting"];

function formatSize(bytes) {
  return bytes > 1048576
    ? `${(bytes / 1048576).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function formatTime(seconds) {
  seconds = Math.floor(seconds);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function StageList({ stage }) {
  const stages = [
    ["uploading", "Upload"],
    ["preparing", "Prepare audio"],
    ["downloading_model", "Get the AI model"],
    ["separating", "Separate"],
    ["exporting", "Save files"],
  ];
  const activeIndex = STAGE_ORDER.indexOf(stage);

  return (
    <ol className="stages" aria-label="Processing stages">
      {stages.map(([id, label], index) => (
        <li
          key={id}
          className={index < activeIndex ? "done" : index === activeIndex ? "active" : ""}
        >
          {label}
        </li>
      ))}
    </ol>
  );
}
function viewForJob(job) {
  if (job?.kind === "batch") {
    return ["queued", "preparing", "downloading_model", "separating", "exporting"].includes(job.status)
      ? "progress"
      : "batch-results";
  }
  if (job?.status === "completed") return job.files?.length ? "results" : "empty";
  if (job?.status === "failed") return "error";
  return "progress";
}

export default function App({ initialConfig = null, initialJob = null, initialError = null, routeJobId = null }) {
  const router = useRouter();
  const defaultGoal = initialConfig?.goals.find((item) => item.id === "vocals_music");
  const defaultModel = initialConfig?.models.find((item) => item.id === defaultGoal?.default_model_id);
  const initialStage = initialJob?.stage === "queued" ? "uploading" : initialJob?.stage || "uploading";
  const initialStageMessage = initialJob?.stage === "queued"
    ? "Waiting for your turn in the queue..."
    : initialJob?.stage_message || "Starting...";
  const [config, setConfig] = useState(initialConfig);
  const [goal, setGoal] = useState(defaultModel?.goal || "vocals_music");
  const [modelId, setModelId] = useState(defaultModel?.id || "");
  const [outputs, setOutputs] = useState(defaultModel?.outputs || []);
  const [format, setFormat] = useState("wav");
  const [activeTab, setActiveTab] = useState("single");
  const [file, setFile] = useState(null);
  const [fileMessage, setFileMessage] = useState("");
  const [fileInvalid, setFileInvalid] = useState(false);
  const [folderFiles, setFolderFiles] = useState([]);
  const [folderName, setFolderName] = useState("");
  const [skippedFolderFiles, setSkippedFolderFiles] = useState(0);
  const [view, setView] = useState(initialError ? "error" : initialJob ? viewForJob(initialJob) : "setup");
  const [stage, setStage] = useState(initialStage);
  const [stageMessage, setStageMessage] = useState(initialStageMessage);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [elapsed, setElapsed] = useState(initialJob?.elapsed_seconds || 0);
  const [job, setJob] = useState(initialJob);
  const [error, setError] = useState(initialError || initialJob?.error || null);
  const [lastModelId, setLastModelId] = useState("");
  const [modelPreferenceReady, setModelPreferenceReady] = useState(false);
  const fileInputRef = useRef(null);
  const folderInputRef = useRef(null);
  const pollRef = useRef(null);
  const timerRef = useRef(null);
  const startTimeRef = useRef(0);
  const batchRef = useRef(null);

  const goalObject = config?.goals.find((item) => item.id === goal);
  const modelObject = config?.models.find((item) => item.id === modelId);
  const startHint = !file
    ? "Choose a song to begin."
    : outputs.length === 0
      ? "Pick at least one file you want to get."
      : "";

  async function loadConfig() {
    try {
      const response = await fetch("/api/config");
      if (!response.ok) throw new Error();
      const nextConfig = await response.json();
      setConfig(nextConfig);
      const initialGoal = nextConfig.goals.find((item) => item.id === goal);
      if (initialGoal) {
        const nextModel = nextConfig.models.find((item) => item.id === modelId)
          || nextConfig.models.find((item) => item.id === initialGoal.default_model_id);
        if (nextModel) {
          setGoal(nextModel.goal);
          setModelId(nextModel.id);
          setOutputs(nextModel.outputs);
        }
      }
      setError(null);
      setView("setup");
    } catch {
      setError({
        message: "Could not reach the Split My Music server.",
        suggestion: "Check that the server is running, then reload this page.",
      });
      setView("error");
    }
  }

  useEffect(() => {
    if (!initialConfig) loadConfig();
    return () => {
      clearInterval(pollRef.current);
      clearInterval(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!config) return;
    let savedModelId = null;
    try {
      savedModelId = window.localStorage.getItem(MODEL_STORAGE_KEY);
    } catch (storageError) {
      console.warn("Could not read the saved model preference.", storageError);
    }
    const savedModel = config.models.find((item) =>
      item.id === savedModelId
      && config.goals.some((configuredGoal) => configuredGoal.id === item.goal),
    );
    if (savedModel) {
      setGoal(savedModel.goal);
      setModelId(savedModel.id);
      setOutputs(savedModel.outputs);
    }
    setModelPreferenceReady(true);
  }, [config]);

  useEffect(() => {
    if (!modelPreferenceReady || !modelId) return;
    try {
      window.localStorage.setItem(MODEL_STORAGE_KEY, modelId);
    } catch (storageError) {
      console.warn("Could not save the model preference.", storageError);
    }
  }, [modelId, modelPreferenceReady]);

  function selectGoal(id) {
    setGoal(id);
    const selectedGoal = config.goals.find((item) => item.id === id);
    if (!selectedGoal) return;
    setModelId(selectedGoal.default_model_id);
    const model = config.models.find((item) => item.id === selectedGoal.default_model_id);
    if (model) setOutputs(model.outputs);
  }

  function selectModel(id) {
    setModelId(id);
    const model = config.models.find((item) => item.id === id);
    if (!model) return;
    setGoal(model.goal);
    setOutputs(model.outputs);
  }

  function toggleOutput(id) {
    setOutputs((current) =>
      current.includes(id)
        ? current.filter((output) => output !== id)
        : [...current, id],
    );
  }

  function setSelectedFile(selectedFile) {
    if (!selectedFile) return;
    setFileInvalid(false);
    const extension = (selectedFile.name.split(".").pop() || "").toLowerCase();

    if (!SUPPORTED_EXTENSIONS.includes(extension)) {
      setFile(null);
      setFileInvalid(true);
      setFileMessage("That file type is not supported. Please choose an MP3, WAV, FLAC, M4A, AAC, OGG or OPUS file.");
    } else if (selectedFile.size === 0) {
      setFile(null);
      setFileInvalid(true);
      setFileMessage("That file is empty. Please choose another one.");
    } else if (selectedFile.size > config.limits.max_upload_mb * 1048576) {
      setFile(null);
      setFileInvalid(true);
      setFileMessage(`That file is ${formatSize(selectedFile.size)}, which is over the ${config.limits.max_upload_mb} MB limit.`);
    } else {
      setFile(selectedFile);
      setFileMessage(`Selected: ${selectedFile.name} (${formatSize(selectedFile.size)})`);
    }
  }

  function setSelectedFolder(selectedFiles) {
    const allFiles = Array.from(selectedFiles);
    const supportedFiles = allFiles.filter((selectedFile) => {
      const extension = (selectedFile.name.split(".").pop() || "").toLowerCase();
      return SUPPORTED_EXTENSIONS.includes(extension)
        && selectedFile.size > 0
        && selectedFile.size <= config.limits.max_upload_mb * 1048576;
    }).sort((a, b) => a.webkitRelativePath.localeCompare(b.webkitRelativePath));
    const acceptedFiles = [];
    let acceptedBytes = 0;
    for (const selectedFile of supportedFiles) {
      if (
        acceptedFiles.length >= config.limits.max_batch_files
        || acceptedBytes + selectedFile.size > config.limits.max_batch_upload_mb * 1048576
      ) {
        continue;
      }
      acceptedFiles.push(selectedFile);
      acceptedBytes += selectedFile.size;
    }
    const firstPath = allFiles[0]?.webkitRelativePath || "";

    setFolderName(firstPath.split("/")[0] || "Selected folder");
    setFolderFiles(acceptedFiles);
    setSkippedFolderFiles(allFiles.length - acceptedFiles.length);
    if (folderInputRef.current) folderInputRef.current.value = "";
  }

  function clearTimers() {
    clearInterval(timerRef.current);
    clearInterval(pollRef.current);
  }

  function showError(nextError, canRetry = true) {
    clearTimers();
    setError({ ...nextError, canRetry });
    setView("error");
  }

  function pollJob(jobId) {
    clearInterval(pollRef.current);

    const poll = async () => {
      try {
        const response = await fetch(`/api/jobs/${jobId}`);
        const nextJob = await response.json();
        if (!response.ok) return;
        setJob(nextJob);

        if (nextJob.status === "completed") {
          clearTimers();
          setView(viewForJob(nextJob));
        } else if (nextJob.status === "failed") {
          if (nextJob.kind === "batch") {
            setView("batch-results");
          } else {
            showError(nextJob.error || {});
          }
        } else {
          setStage(nextJob.stage === "queued" ? "uploading" : nextJob.stage);
          setStageMessage(
            nextJob.stage === "queued"
              ? "Waiting for your turn in the queue..."
              : nextJob.stage_message,
          );
        }
      } catch {
        // A transient polling failure is retried on the next interval.
      }
    };

    poll();
    pollRef.current = setInterval(poll, 1500);
  }

  useEffect(() => {
    if (!routeJobId) {
      setJob(null);
      setView(initialError ? "error" : "setup");
      return;
    }

    let active = true;
    async function resumeJob() {
      if (initialError) return;
      try {
        let nextJob = initialJob?.id === routeJobId ? initialJob : null;
        if (!nextJob) {
          const response = await fetch(`/api/jobs/${encodeURIComponent(routeJobId)}`);
          if (!response.ok) throw new Error("Could not load this job.");
          nextJob = await response.json();
        }
        if (!active) return;
        setJob(nextJob);
        if (nextJob.status === "completed") {
          setView(viewForJob(nextJob));
        } else if (nextJob.status === "failed") {
          if (nextJob.kind === "batch") {
            setView("batch-results");
          } else {
            setError(nextJob.error || { message: "This song could not be processed." });
            setView("error");
          }
        } else {
          setStage(nextJob.stage === "queued" ? "uploading" : nextJob.stage);
          setStageMessage(nextJob.stage_message || "Processing your song...");
          const elapsedSeconds = nextJob.elapsed_seconds || 0;
          setElapsed(elapsedSeconds);
          startTimeRef.current = Date.now() - elapsedSeconds * 1000;
          clearInterval(timerRef.current);
          timerRef.current = setInterval(() => {
            setElapsed((Date.now() - startTimeRef.current) / 1000);
          }, 1000);
          pollJob(routeJobId);
        }
      } catch {
        if (!active) return;
        setError({
          message: "Could not load this job.",
          suggestion: "Check the link or return to the setup page.",
          canRetry: false,
        });
        setView("error");
      }
    }
    resumeJob();
    return () => {
      active = false;
      clearInterval(pollRef.current);
      clearInterval(timerRef.current);
    };
  }, [routeJobId, initialJob, initialError]);

  function start(fileToUpload = file, modelOverride) {
    if (!fileToUpload) return;
    const selectedModel = modelOverride || modelId;
    setLastModelId(selectedModel);
    setView("progress");
    setStage("uploading");
    setStageMessage("Uploading your song...");
    setUploadPercent(0);
    startTimeRef.current = Date.now();
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setElapsed((Date.now() - startTimeRef.current) / 1000);
    }, 1000);

    const formData = new FormData();
    formData.append("file", fileToUpload);
    formData.append("goal", goal);
    formData.append("model", selectedModel);
    formData.append("outputs", outputs.join(","));
    formData.append("output_format", format);

    const request = new XMLHttpRequest();
    request.open("POST", "/api/jobs");
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        setUploadPercent(Math.round((event.loaded / event.total) * 100));
      }
    };
    request.onerror = () => {
      showError({
        message: "The upload was interrupted.",
        suggestion: "Check your connection to the server and try again.",
      });
    };
    request.onload = () => {
      let body = {};
      try {
        body = JSON.parse(request.responseText);
      } catch {
        body = {};
      }
      if (request.status === 202) {
        router.push(`/jobs/${encodeURIComponent(body.id)}`);
      } else {
        showError(body.error || {
          message: "The server could not accept this file.",
          suggestion: "Try again with another file.",
        });
      }
    };
    request.send(formData);
  }

  function startBatch() {
    if (!folderFiles.length || outputs.length === 0) return;
    clearTimers();
    batchRef.current = { files: folderFiles, name: folderName };
    setView("progress");
    setStage("uploading");
    setStageMessage(`Uploading ${folderFiles.length} files from ${folderName}...`);
    setUploadPercent(0);
    startTimeRef.current = Date.now();
    timerRef.current = setInterval(() => {
      setElapsed((Date.now() - startTimeRef.current) / 1000);
    }, 1000);

    const formData = new FormData();
    for (const folderFile of folderFiles) {
      const relativePath = folderFile.webkitRelativePath || folderFile.name;
      formData.append("files", folderFile, relativePath);
      formData.append("relative_paths", relativePath);
    }
    formData.append("folder_name", folderName);
    formData.append("goal", goal);
    formData.append("model", modelId);
    formData.append("outputs", outputs.join(","));
    formData.append("output_format", format);

    const request = new XMLHttpRequest();
    request.open("POST", "/api/batches");
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        setUploadPercent(Math.round((event.loaded / event.total) * 100));
      }
    };
    request.onerror = () => showError({
      message: "The folder upload was interrupted.",
      suggestion: "Check your connection to the server and try the folder again.",
    });
    request.onload = () => {
      let body = {};
      try {
        body = JSON.parse(request.responseText);
      } catch {
        body = {};
      }
      if (request.status === 202 && body.id) {
        router.push(`/jobs/${encodeURIComponent(body.id)}`);
      } else {
        showError(body.error || {
          message: "The server could not accept this folder.",
          suggestion: "Choose a smaller folder or try again.",
        });
      }
    };
    request.send(formData);
  }

  function reset(clearFile) {
    clearTimers();
    batchRef.current = null;
    if (clearFile) {
      setFile(null);
      setFileMessage("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      setFolderFiles([]);
      setFolderName("");
      setSkippedFolderFiles(0);
      if (folderInputRef.current) folderInputRef.current.value = "";
    }
    loadConfig();
    setView("setup");
    if (routeJobId) router.push("/");
  }

  function useLightModel() {
    setGoal("vocals_music");
    setModelId(LIGHT_MODEL);
    const model = config?.models.find((item) => item.id === LIGHT_MODEL);
    if (model) setOutputs(model.outputs);
    setTimeout(() => start(LIGHT_MODEL), 0);
  }

  if (!config && view !== "error") {
    return <main className="wrap"><p className="panel">Loading...</p></main>;
  }

  const heavyError = lastModelId &&
    lastModelId !== LIGHT_MODEL &&
    ["OUT_OF_MEMORY", "DEVICE_INCOMPATIBLE", "PROCESSING_FAILED", "MODEL_LOAD_FAILED", "MODEL_DOWNLOAD_FAILED"].includes(error?.code);

  return (
    <>
      <header className="hero">
        <div className="wrap hero-inner">
          <div className="brand">
            <img src="/favicon.svg" alt="" width="44" height="44" />
            <div>
              <h1>Split My Music</h1>
              <p className="tagline">Pull a song apart: vocals, music, drums, bass and more.</p>
            </div>
          </div>
          <ul className="badges" aria-label="Server information">
            <li className="badge">{config ? `Processing on: ${config.hardware.device_label}` : "Checking device…"}</li>
            <li className="badge">Runs on your own server</li>
            <li className="badge">Models are saved for next time</li>
          </ul>
        </div>
      </header>

      <main id="main" className="wrap">
        {view === "setup" && (
          <section aria-labelledby="setupTitle">
            <h2 id="setupTitle" className="sr-only">Set up your separation</h2>
            <nav className="tab-nav" role="tablist" aria-label="Choose how to add audio">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "single"}
                className={`tab${activeTab === "single" ? " active" : ""}`}
                onClick={() => setActiveTab("single")}
              >
                Single song
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "folder"}
                className={`tab${activeTab === "folder" ? " active" : ""}`}
                onClick={() => setActiveTab("folder")}
              >
                Folder batch
              </button>
            </nav>
            <form onSubmit={(event) => { event.preventDefault(); activeTab === "folder" ? startBatch() : start(); }} noValidate>
              {activeTab === "single"
                ?
                <fieldset className="step">
                <legend><span className="num">1</span> Choose a song</legend>
                <div
                  className="dropzone"
                  role="button"
                  tabIndex="0"
                  aria-describedby="dropHelp"
                  aria-label="Choose an audio file, or drop one here"
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragEnter={(event) => { event.preventDefault(); event.currentTarget.classList.add("over"); }}
                  onDragOver={(event) => { event.preventDefault(); event.currentTarget.classList.add("over"); }}
                  onDragLeave={(event) => { event.preventDefault(); event.currentTarget.classList.remove("over"); }}
                  onDrop={(event) => {
                    event.preventDefault();
                    event.currentTarget.classList.remove("over");
                    setSelectedFile(event.dataTransfer.files[0]);
                  }}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".mp3,.wav,.flac,.m4a,.aac,.ogg,.opus,audio/*"
                    hidden
                    onChange={(event) => setSelectedFile(event.target.files[0])}
                  />
                  <svg aria-hidden="true" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
                  <p className="drop-main">{file ? "Change song" : <>Drop an audio file here, or <span className="link">browse</span></>}</p>
                  <p className="muted" id="dropHelp">MP3, WAV, FLAC, M4A, AAC, OGG or OPUS · up to <span>{config.limits.max_upload_mb}</span> MB · <span>{config.limits.max_duration_minutes}</span> minutes</p>
                </div>
                {fileMessage && <p className={`file-info${fileInvalid ? " bad" : ""}`}>{fileMessage}</p>}
                </fieldset>
                :
                <fieldset className="step">
                <legend><span className="num">1</span> Choose a folder of songs</legend>
                <input
                  ref={folderInputRef}
                  className="folder-input"
                  type="file"
                  multiple
                  webkitdirectory=""
                  directory=""
                  accept=".mp3,.wav,.flac,.m4a,.aac,.ogg,.opus,audio/*"
                  onChange={(event) => setSelectedFolder(event.target.files)}
                  aria-label="Choose a folder containing audio files"
                  hidden
                />
                <button type="button" className="btn ghost" onClick={() => folderInputRef.current?.click()}>
                  Choose folder
                </button>
                <p className="muted">Choose a folder to upload its supported audio files to the server. They are saved there, processed one at a time, and remain available if you refresh the job page. The batch limit is {config.limits.max_batch_files} files and {config.limits.max_batch_upload_mb} MB total.</p>
                {folderName && (
                  <div className="folder-summary" aria-live="polite">
                    <strong>{folderName}</strong>
                    <span>{folderFiles.length} supported audio {folderFiles.length === 1 ? "file" : "files"}</span>
                    {skippedFolderFiles > 0 && <span className="tag warn">{skippedFolderFiles} unsupported, empty or over-limit skipped</span>}
                    {folderFiles.length > 0 && (
                      <ul className="folder-file-list">
                        {folderFiles.slice(0, 5).map((folderFile) => (
                          <li key={folderFile.webkitRelativePath}>{folderFile.webkitRelativePath}</li>
                        ))}
                        {folderFiles.length > 5 && <li>and {folderFiles.length - 5} more...</li>}
                      </ul>
                    )}
                    {folderFiles.length === 0 && <p className="hint">No supported audio files found within this folder.</p>}
                  </div>
                )}
              </fieldset>}

              <fieldset className="step">
                <legend><span className="num">2</span> What do you want to separate?</legend>
                <div className="goals" role="radiogroup" aria-label="Separation goal">
                  {config.goals.map((item) => (
                    <label className="goal" key={item.id}>
                      <input type="radio" name="goal" value={item.id} checked={goal === item.id} onChange={() => selectGoal(item.id)} />
                      <strong>{item.label}</strong>
                      <span>{item.description}</span>
                    </label>
                  ))}
                </div>
                <div className="tracks-block">
                  <p className="label" id="tracksLabel">Files you will get</p>
                  <div className="pills" role="group" aria-labelledby="tracksLabel">
                    {modelObject?.outputs.map((output) => (
                      <label className="pill" key={output} title={config.tracks[output].description}>
                        <input type="checkbox" checked={outputs.includes(output)} onChange={() => toggleOutput(output)} />
                        <span>{config.tracks[output].label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </fieldset>

              <fieldset className="step">
                <legend><span className="num">3</span> File format</legend>
                <div className="segmented" role="radiogroup" aria-label="Output format">
                  {config.output_formats.map((item) => (
                    <label className="seg" key={item.id}>
                      <input type="radio" name="format" value={item.id} checked={format === item.id} onChange={() => setFormat(item.id)} />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
                <p className="muted">{config.output_formats.find((item) => item.id === format)?.description}</p>

                <details className="advanced">
                  <summary>Advanced: choose the AI model</summary>
                  <div className="advanced-body">
                    <label htmlFor="modelSelect" className="label">Model</label>
                    <select id="modelSelect" value={modelId} onChange={(event) => selectModel(event.target.value)}>
                      {config.models.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
                    </select>
                    {modelObject && (
                      <div className="model-info" aria-live="polite">
                        <div>{modelObject.description}</div>
                        <div>
                          <span className={`tag ${modelObject.cached ? "ok" : "warn"}`}>{modelObject.cache_status}</span>
                          <span className="tag neutral">{modelObject.architecture}</span>
                          <span className={`tag ${modelObject.recommended_device === "gpu_recommended" ? "warn" : "ok"}`}>
                            {modelObject.recommended_device === "gpu_recommended" ? "GPU recommended (slow on CPU)" : "Works on CPU and GPU"}
                          </span>
                        </div>
                        <div className="muted">Files it can create: {modelObject.outputs.map((id) => config.tracks[id].label).join(", ")}. License: {modelObject.license_note}</div>
                      </div>
                    )}
                    <p className="muted">Only tested models are listed. Each one only offers the files it can really create.</p>
                  </div>
                </details>
              </fieldset>

              <div className="actions">
                {activeTab === "single" ? (
                  <>
                    <button type="submit" className="btn primary" disabled={Boolean(startHint)}>Split my song</button>
                    <p className="muted">{startHint}</p>
                  </>
                ) : (
                  <>
                    <button type="submit" className="btn primary" disabled={!folderFiles.length || outputs.length === 0}>
                      Process {folderFiles.length || ""} {folderFiles.length === 1 ? "song" : "songs"}
                    </button>
                    {outputs.length === 0 && <p className="muted">Pick at least one output file to continue.</p>}
                  </>
                )}
              </div>
            </form>
          </section>
        )}

        {view === "progress" && (
          <section className="panel" aria-labelledby="progTitle">
            <h2 id="progTitle" tabIndex="-1">Working on it…</h2>
            {(batchRef.current || job?.kind === "batch") && (
              <p className="muted">
                {job?.kind === "batch"
                  ? `Folder batch — ${job.items.filter((item) => ["completed", "failed"].includes(item.status)).length} of ${job.items.length} files finished`
                  : `Folder batch — uploading ${batchRef.current.files.length} files from ${batchRef.current.name}`}
              </p>
            )}
            <StageList stage={stage} />
            <p className="stage-msg" role="status" aria-live="polite">{stageMessage}</p>
            <div className="bar"><div className="bar-fill" style={{ width: `${uploadPercent}%` }} /></div>
            <p className="muted">Time so far: {formatTime(elapsed)}. This can take a few minutes on CPU — you can leave this tab open.</p>
          </section>
        )}

        {view === "results" && (
          <section className="panel" aria-labelledby="resTitle">
            <div className="res-head">
              <div>
                <h2 id="resTitle" tabIndex="-1">Your files are ready</h2>
                <p className="muted">Finished in {formatTime(job.elapsed_seconds || 0)} · {job.model.name} · {job.files[0].format_label}</p>
              </div>
              <div className="res-actions">
                <a className="btn primary" href={job.zip_url}>Download all (.zip)</a>
                <button type="button" className="btn ghost" onClick={() => reset(true)}>Split another song</button>
              </div>
            </div>
            <div className="track-list">
              {job.files.map((item) => (
                <article className="track" key={item.id}>
                  <div>
                    <h3>{item.label}</h3>
                    <div className="meta">{item.description} · {item.format_label} · {formatSize(item.size_bytes)}</div>
                  </div>
                  <a className="btn ghost small" href={item.download_url} aria-label={`Download ${item.label}`}>Download</a>
                  <audio controls preload="none" src={item.stream_url} aria-label={`Play ${item.label}`} />
                </article>
              ))}
            </div>
          </section>
        )}

        {view === "batch-results" && (
          <section className="panel" aria-labelledby="batchTitle">
            <div className="res-head">
              <div>
                <h2 id="batchTitle" tabIndex="-1">Folder processing complete</h2>
                <p className="muted">
                  {job?.items.filter((item) => item.status === "completed").length || 0} completed · {job?.items.filter((item) => item.status === "failed").length || 0} failed
                  {job?.original_filename ? ` · ${job.original_filename}` : ""}
                </p>
              </div>
              <div className="res-actions">
                {job?.zip_url && <a className="btn primary" href={job.zip_url}>Download all (.zip)</a>}
                <button type="button" className="btn ghost" onClick={() => { reset(true); setActiveTab("folder"); }}>Process another folder</button>
              </div>
            </div>
            {job?.error && <p className="hint" role="alert">{job.error.message} {job.error.suggestion}</p>}
            <div className="batch-results">
              {(job?.items || []).map((item) => (
                <details className={`batch-item${item.status === "failed" ? " batch-failed" : ""}`} key={item.index}>
                  <summary>
                    <span>{item.original_filename}</span>
                    <span className={`tag ${item.status === "failed" ? "warn" : "ok"}`}>{item.status === "failed" ? "Failed" : "Complete"}</span>
                  </summary>
                  {item.error ? (
                    <p className="hint">{item.error.message}{item.error.suggestion ? ` ${item.error.suggestion}` : ""}</p>
                  ) : (
                    <>
                      <div className="track-list">
                        {item.files.map((track) => (
                          <article className="track" key={track.id}>
                            <div>
                              <h3>{track.label}</h3>
                              <div className="meta">{track.description} · {track.format_label} · {formatSize(track.size_bytes)}</div>
                            </div>
                            <a className="btn ghost small" href={track.download_url} aria-label={`Download ${track.label}`}>Download</a>
                            <audio controls preload="none" src={track.stream_url} aria-label={`Play ${track.label}`} />
                          </article>
                        ))}
                      </div>
                    </>
                  )}
                </details>
              ))}
            </div>
          </section>
        )}

        {view === "error" && (
          <section className="panel error" role="alert" aria-labelledby="errTitle">
            <h2 id="errTitle" tabIndex="-1">That didn&apos;t work</h2>
            <p>{error?.message || "Something went wrong."}</p>
            {error?.suggestion && <p className="hint">{error.suggestion}</p>}
            <div className="res-actions">
              {error?.canRetry !== false && file && <button type="button" className="btn primary" onClick={start}>Try again</button>}
              {heavyError && <button type="button" className="btn ghost" onClick={useLightModel}>Use the lighter model</button>}
              <button type="button" className="btn ghost" onClick={() => reset(true)}>Choose another file</button>
            </div>
          </section>
        )}

        {view === "empty" && (
          <section className="panel">
            <h2>No files were created</h2>
            <p>The song finished, but nothing came out. Try a different song or model.</p>
            <button type="button" className="btn primary" onClick={() => reset(true)}>Start over</button>
          </section>
        )}
      </main>

      <footer className="wrap foot">
        <p>Your music is processed only on the machine running Split My Music. Finished files are deleted automatically after <span>{config?.limits.retention_hours || 24}</span> hours.</p>
        <p>Powered by <a href="https://github.com/nomadkaraoke/python-audio-separator" target="_blank" rel="noopener">python-audio-separator</a>. Models by Ultimate Vocal Remover contributors and Meta AI (Demucs). Please only process music you have the right to use.</p>
      </footer>
    </>
  );
}
