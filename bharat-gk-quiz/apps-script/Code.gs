const CONTENT_ROOT_FOLDER_ID = "REPLACE_WITH_GOOGLE_DRIVE_FOLDER_ID";

function doGet(event) {
  try {
    const root = DriveApp.getFolderById(CONTENT_ROOT_FOLDER_ID);
    const action = event && event.parameter ? event.parameter.action : "";
    let result;

    if (action === "catalog") {
      result = readJsonFile(root, "catalog.json");
    } else if (action === "subject") {
      const subjectId = event.parameter.id || "";
      if (!/^[a-z0-9-]+$/.test(subjectId)) {
        throw new Error("The requested topic ID is invalid.");
      }
      const catalog = readJsonFile(root, "catalog.json");
      const subject = findSubject(catalog, subjectId);
      if (!subject || !subject.drivePath) {
        throw new Error("That topic is not present in the published catalog.");
      }
      result = readJsonFile(root, subject.drivePath);
    } else {
      throw new Error("Use action=catalog or action=subject&id=TOPIC_ID.");
    }

    return jsonOutput(result);
  } catch (error) {
    return jsonOutput({ error: error.message || "The content could not be loaded." });
  }
}

function findSubject(catalog, subjectId) {
  for (const group of catalog.groups || []) {
    for (const exam of group.exams || []) {
      const subject = (exam.subjects || []).find((item) => item.id === subjectId);
      if (subject) return subject;
    }
  }
  return null;
}

function readJsonFile(root, path) {
  const parts = path.split("/");
  if (!path || parts.some((part) => !part || part === "." || part === "..")) {
    throw new Error("A content file path is invalid.");
  }
  let folder = root;
  for (const folderName of parts.slice(0, -1)) {
    const folders = folder.getFoldersByName(folderName);
    if (!folders.hasNext()) throw new Error(`The Drive folder "${folderName}" was not found.`);
    folder = folders.next();
  }
  const files = folder.getFilesByName(parts[parts.length - 1]);
  if (!files.hasNext()) throw new Error(`The Drive file "${path}" was not found.`);
  return JSON.parse(files.next().getBlob().getDataAsString("UTF-8"));
}

function jsonOutput(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
