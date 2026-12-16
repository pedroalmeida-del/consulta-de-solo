// Windows 10/11, .NET Framework and Portuguese OCR. Invoked by scan-titles.mjs.
using System;
using System.IO;
using System.Text;
using Windows.Foundation;
using System.Threading;
using Windows.Data.Pdf;
using Windows.Graphics.Imaging;
using Windows.Media.Ocr;
using Windows.Storage;
using Windows.Storage.Streams;
using Windows.Globalization;

class ScanTitles {
    static int Main(string[] args) {
        try {
            Console.OutputEncoding = new UTF8Encoding(false);
            Scan(args);
            return 0;
        } catch(Exception e) {
            Console.Error.WriteLine(e.Message);
            return 1;
        }
    }

    static T Read<T>(IAsyncOperation<T> operation) {
        using (var done = new ManualResetEventSlim()) {
            operation.Completed = (op, status) => done.Set();
            done.Wait();
            return operation.GetResults();
        }
    }

    static void Render(IAsyncAction operation) {
        using (var done = new ManualResetEventSlim()) {
            operation.Completed = (op, status) => done.Set();
            done.Wait();
            operation.GetResults();
        }
    }

    static void Scan(string[] args) {
        var engine = OcrEngine.TryCreateFromLanguage(new Language("pt-PT"));
        if (engine == null) throw new Exception("Windows OCR pt-PT unavailable");
        var file = Read(StorageFile.GetFileFromPathAsync(Path.GetFullPath(args[0])));
        var doc = Read(PdfDocument.LoadFromFileAsync(file));
        uint page = uint.Parse(args[1]), size = uint.Parse(args[2]);
        if (page > doc.PageCount) throw new Exception("Only " + doc.PageCount + " pages");
        for (uint n = page == 0 ? 1 : page; n <= (page == 0 ? doc.PageCount : page); n++) {
            using (var p = doc.GetPage(n-1))
            using (var stream = new InMemoryRandomAccessStream()) {
                var opt = new PdfPageRenderOptions();
                if (p.Size.Width > p.Size.Height) opt.DestinationWidth = size;
                else opt.DestinationHeight = size;
                Render(p.RenderToStreamAsync(stream, opt));
                stream.Seek(0);
                var decoder = Read(BitmapDecoder.CreateAsync(stream));
                using (var image = Read(decoder.GetSoftwareBitmapAsync())) {
                    var result = Read(engine.RecognizeAsync(image));
                    var lines = new StringBuilder();
                    foreach (var line in result.Lines) lines.AppendLine(line.Text);
                    Console.WriteLine("{0} {1} {2}", n, doc.PageCount,
                        Convert.ToBase64String(Encoding.UTF8.GetBytes(lines.ToString())));
                }
            }
        }
    }
}
