import { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from './store/store';
import { useAppDispatch, useAppSelector } from './store/hooks';
import { setNotice } from './store/slices/filesSlice';
import { addPhotos } from './lib/photos';
import CropMarks from './components/CropMarks';
import IconButton from './components/IconButton';
import Tooltip from './components/Tooltip';
import HomePage from './pages/HomePage';
import ImageViewerPage from './pages/ImageViewerPage';

/** The whole window accepts photos, on every page. */
function DropTarget() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const hasFiles = (event: DragEvent) => !!event.dataTransfer?.types.includes('Files');
    const handleOver = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      setDragging(true);
    };
    const handleLeave = (event: DragEvent) => {
      if (!event.relatedTarget) setDragging(false); // Left the window, not just an element
    };
    const handleDrop = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      setDragging(false);
      dispatch(addPhotos(Array.from(event.dataTransfer!.files)));
      navigate('/');
    };
    window.addEventListener('dragover', handleOver);
    window.addEventListener('dragleave', handleLeave);
    window.addEventListener('drop', handleDrop);
    return () => {
      window.removeEventListener('dragover', handleOver);
      window.removeEventListener('dragleave', handleLeave);
      window.removeEventListener('drop', handleDrop);
    };
  }, [dispatch, navigate]);

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-20 flex items-center justify-center bg-chrome/97 transition-opacity duration-100 ${dragging ? 'opacity-100' : 'opacity-0'}`}
      aria-hidden={!dragging}
    >
      <CropMarks className={dragging ? 'inset-4!' : 'inset-[30%]!'} />
      <p className="text-xl font-semibold">Drop to add</p>
    </div>
  );
}

function Notice() {
  const dispatch = useAppDispatch();
  const notice = useAppSelector((state) => state.files.notice);
  if (!notice) return null;
  return (
    <div role="status" className="fixed inset-x-4 bottom-4 z-10 mx-auto flex w-fit max-w-lg items-center gap-2 rounded-lg bg-ink py-1.5 pr-1.5 pl-4 text-chrome">
      <p>{notice}</p>
      <IconButton icon="close" label="Dismiss" onClick={() => dispatch(setNotice(null))} />
    </div>
  );
}

function App() {
  return (
    <Provider store={store}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/image/:fileId" element={<ImageViewerPage />} />
        </Routes>
        <Notice />
        <DropTarget />
        <Tooltip />
      </BrowserRouter>
    </Provider>
  );
}

export default App;
