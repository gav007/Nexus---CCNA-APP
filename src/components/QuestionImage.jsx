// QuestionImage.jsx
// Renders one image for a question exhibit.
//
// The image mapping stays in helpers/imagePaths.js. This component only
// decides whether to show the image or a clear warning card.

import { useState } from 'react';
import { getImagePath } from '../helpers/imagePaths';

function QuestionImage({ image, sourceId }) {
  const [failedInBrowser, setFailedInBrowser] = useState(false);

  if (image.found_locally === false) {
    return (
      <div className="image-missing">
        Image not found during extraction: <code>{image.filename}</code>
      </div>
    );
  }

  const localPath = getImagePath(sourceId, image.filename);

  if (!localPath) {
    return (
      <div className="image-missing">
        No asset folder mapped for source <code>{sourceId}</code>.
        Expected file: <code>{image.filename}</code>
      </div>
    );
  }

  if (failedInBrowser) {
    return (
      <div className="image-missing">
        Image failed to load in browser: <code>{image.filename}</code>
      </div>
    );
  }

  return (
    <div className="question-image-wrap">
      <img
        src={localPath}
        alt={image.alt || 'Question exhibit'}
        className="question-image"
        onError={() => setFailedInBrowser(true)}
      />
    </div>
  );
}

export default QuestionImage;
